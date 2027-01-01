// ARUS ES V3 — pure curling logic (shared by game + playtest). No DOM here.
// Classic script so the game runs from file:// ; also require()-able from node.
const CurlLogic = (() => {
const SHEET = {
  left: 70, right: 1210, top: 118, bottom: 562,
  hackX: 150, centreY: 340,
  houseX: 1030, houseY: 340, houseR: 148,
  hogNearX: 300, hogFarX: 812,
  teeX: 1030, backX: 1178,
  stoneR: 21,
};
const SHOTS = {
  DRAW:    { key:'1', ideal: 82, lo: 76, hi: 88, label:'DRAW',    desc:'Berhenti di button' },
  GUARD:   { key:'2', ideal: 70, lo: 62, hi: 75, label:'GUARD',   desc:'Jaga di FGZ' },
  FREEZE:  { key:'3', ideal: 84, lo: 79, hi: 89, label:'FREEZE',  desc:'Nempel batu lawan' },
  TAKEOUT: { key:'4', ideal: 96, lo: 91, hi: 100,label:'TAKEOUT', desc:'Buang batu lawan' },
};
function mulberry32(seed){ let a=seed>>>0; return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function weightToSpeed(w){ return 120 + 3.45*w; }          // px/s
function speedToStopDistance(v, friction=92){ return v*v/(2*friction); }
function makeStone(team,x,y){ return {team,x,y,vx:0,vy:0,r:SHEET.stoneR,angle:0,spin:0,moving:false,out:false,id:Math.random()}; }
// One physics step. opts: {friction, curl (applied to moving stone), sweeping}
function stepStone(s, dt, opts={}){
  const speed = Math.hypot(s.vx,s.vy);
  if(speed<=0.01){ s.vx=0;s.vy=0;s.moving=false; return s; }
  const friction = opts.friction ?? 92;
  // curl: lateral acceleration perpendicular to travel, sign by spin
  if(s.spin!==0 && speed>20){
    const px=-s.vy/speed, py=s.vx/speed;
    const lat = s.spin * 17 * (opts.sweeping?0.45:1) * Math.min(1,speed/260);
    s.vx += px*lat*dt; s.vy += py*lat*dt;
  }
  const ns = Math.max(0, speed - friction*dt);
  const k = speed>0 ? ns/speed : 0;
  s.vx*=k; s.vy*=k;
  s.x += s.vx*dt; s.y += s.vy*dt;
  s.angle += s.spin * 3.4 * dt;               // visible handle rotation (rad)
  s.moving = ns>4;
  if(ns<=4){ s.vx=0;s.vy=0;s.moving=false; }
  return s;
}
// Elastic equal-mass collision; returns true if they hit.
function collide(a,b){
  const dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy), min=a.r+b.r;
  if(d===0||d>=min) return false;
  const nx=dx/d, ny=dy/d, overlap=(min-d)/2;
  a.x-=nx*overlap; a.y-=ny*overlap; b.x+=nx*overlap; b.y+=ny*overlap;
  const rvx=b.vx-a.vx, rvy=b.vy-a.vy, vn=rvx*nx+rvy*ny;
  if(vn>=0) return true;
  const imp=-vn; // equal mass, restitution ~0.96
  a.vx-=imp*nx*0.98; a.vy-=imp*ny*0.98;
  b.vx+=imp*nx*0.98; b.vy+=imp*ny*0.98;
  b.spin = a.spin*0.35; a.spin*=0.55;
  a.moving=Math.hypot(a.vx,a.vy)>4; b.moving=Math.hypot(b.vx,b.vy)>4;
  return true;
}
function isOutOfSheet(s){
  return s.x < SHEET.left-6 || s.x > SHEET.right+6 || s.y < SHEET.top+8 || s.y > SHEET.bottom-8;
}
function inHouse(s){ return Math.hypot(s.x-SHEET.houseX,s.y-SHEET.houseY) <= SHEET.houseR + s.r*0.4; }
function inFGZ(s){
  return s.x>=SHEET.hogFarX && s.x<SHEET.teeX && !inHouse(s)
      && s.y>SHEET.top && s.y<SHEET.bottom;
}
function distToButton(s){ return Math.hypot(s.x-SHEET.houseX,s.y-SHEET.houseY); }
// End scoring: closest team scores one per stone closer than opponent's best.
function scoreEnd(stones){
  const live = stones.filter(s=>!s.out && inHouse(s));
  const teal = live.filter(s=>s.team==='TEAL').map(distToButton).sort((a,b)=>a-b);
  const gold = live.filter(s=>s.team==='GOLD').map(distToButton).sort((a,b)=>a-b);
  if(!teal.length && !gold.length) return {team:null,points:0};
  if(teal.length && (!gold.length || teal[0]<gold[0])){
    const bar = gold.length?gold[0]:Infinity;
    return {team:'TEAL', points: teal.filter(d=>d<bar).length};
  }
  const bar = teal.length?teal[0]:Infinity;
  return {team:'GOLD', points: gold.filter(d=>d<bar).length};
}
// Hog rule: thrown stone stopping short of far hog line (without reaching play) is removed.
function hogViolation(stone){ return !stone.out && stone.x + stone.r < SHEET.hogFarX; }
// FGZ rule: during first 4 stones of the end, an opponent guard in FGZ may not be removed.
function fgzProtected(throwIndexInEnd){ return throwIndexInEnd < 4; }
// Simple AI: pick shot + target + weight. rng deterministic when seeded.
function aiChoose(stones, rng){
  const mine = stones.filter(s=>!s.out&&s.team==='GOLD');
  const theirs = stones.filter(s=>!s.out&&s.team==='TEAL'&&inHouse(s))
    .sort((a,b)=>distToButton(a)-distToButton(b));
  const jitter = ()=> (rng()-0.5)*14;
  if(theirs.length && distToButton(theirs[0])<70 && rng()<0.72){
    return {shot:'TAKEOUT', tx:theirs[0].x, ty:theirs[0].y+jitter()*0.4, weight:94+rng()*5, curl:(rng()-0.5)*0.5};
  }
  if(mine.some(s=>inHouse(s)) && rng()<0.5){
    return {shot:'GUARD', tx:905, ty:SHEET.centreY+jitter()*2.2, weight:68+rng()*6, curl:(rng()-0.5)*0.6};
  }
  return {shot:'DRAW', tx:SHEET.houseX-8, ty:SHEET.centreY+jitter(), weight:80+rng()*5, curl:(rng()-0.5)*0.7};
}
// Predicted aim path (dotted curve) — same physics, no collisions.
function predictPath(x,y,angle,weight,curl,steps=170){
  const v=weightToSpeed(weight);
  const s={x,y,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v,r:SHEET.stoneR,angle:0,spin:curl,moving:true,out:false};
  const pts=[];
  for(let i=0;i<steps;i++){ stepStone(s,1/30,{}); if(i%2===0)pts.push({x:s.x,y:s.y}); if(!s.moving)break; }
  pts.push({x:s.x,y:s.y});
  return pts;
}

return { SHEET, SHOTS, mulberry32, weightToSpeed, speedToStopDistance, makeStone,
  stepStone, collide, isOutOfSheet, inHouse, inFGZ, distToButton, scoreEnd,
  hogViolation, fgzProtected, aiChoose, predictPath };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CurlLogic;
