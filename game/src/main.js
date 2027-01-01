const { SHEET, SHOTS, mulberry32, weightToSpeed, makeStone, stepStone, collide,
  isOutOfSheet, inHouse, inFGZ, distToButton, scoreEnd, hogViolation,
  fgzProtected, aiChoose, predictPath } = CurlLogic;

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const SCENE = params.get('scene') || '';
const rng = mulberry32(20270101);
const COL = { navy:'#0b2748', deep:'#07182e', teal:'#12b5a5', tealD:'#0a7d74',
  gold:'#f2b63c', goldD:'#c98a1d', red:'#d83a34', ice:'#dceef7', ink:'#10283f' };

const G = {
  mode: SCENE ? 'play' : 'menu',       // menu | play | pause | help | gameover
  phase: 'aim',                        // aim | charge | slide | aiwait | endscore
  end: 1, throwIdx: 0, hammer: 'TEAL',
  score: { TEAL: 0, GOLD: 0 }, endScores: [],
  stones: [], thrown: null, hitAny: false, guardSnapshot: [],
  shot: 'DRAW', aimAngle: 0, curl: 0.55, weight: SHOTS.DRAW.ideal,
  chargeDir: 1, mouse: { x: SHEET.houseX, y: SHEET.centreY },
  msg: '', msgT: 0, aiT: 0, endT: 0, muted: false, sweeping: false,
  trail: [], particles: [], shake: 0, time: 0, frozen: !!SCENE,
  best: +(localStorage.getItem('arus-es-best') || 0),
};
const order = () => Array.from({length:12},(_,i)=> i%2===0 ? (G.hammer==='TEAL'?'GOLD':'TEAL') : G.hammer);
const turnTeam = () => order()[G.throwIdx] || 'TEAL';
const thrownCount = t => G.stones.filter(s=>s.team===t).length + (G.thrown&&G.thrown.team===t?0:0);

// ---------- audio ----------
let AC = null;
function beep(freq, dur=0.12, type='sine', gain=0.06){
  if (G.muted) return;
  try {
    AC = AC || new (window.AudioContext||window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime+dur);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime+dur);
  } catch(e) { /* audio optional */ }
}

// ---------- flow ----------
function say(m, t=3.2){ G.msg = m; G.msgT = t; }
function resetMatch(){
  G.end=1; G.hammer='TEAL'; G.score={TEAL:0,GOLD:0}; G.endScores=[];
  startEnd();
}
function startEnd(){
  G.stones=[]; G.thrown=null; G.throwIdx=0; G.trail=[]; G.particles=[];
  G.shot='DRAW'; G.weight=SHOTS.DRAW.ideal; G.curl=0.55;
  aimAt(SHEET.houseX, SHEET.centreY);
  G.phase = turnTeam()==='TEAL' ? 'aim' : 'aiwait'; G.aiT=1.1;
  say(`END ${G.end} — hammer ${G.hammer==='TEAL'?'TEAL (kamu)':'GOLD (AI)'}`);
}
function aimAt(x,y){
  G.aimAngle = Math.max(-0.34, Math.min(0.34, Math.atan2(y-SHEET.centreY, x-SHEET.hackX)));
  G.mouse = {x,y};
}
function selectShot(name){
  G.shot = name; G.weight = SHOTS[name].ideal;
  const gold = G.stones.filter(s=>!s.out&&s.team==='GOLD').sort((a,b)=>distToButton(a)-distToButton(b));
  if (name==='DRAW') aimAt(SHEET.houseX-6, SHEET.centreY);
  if (name==='GUARD') aimAt(905, SHEET.centreY);
  if (name==='FREEZE') gold.length ? aimAt(gold[0].x-46, gold[0].y) : aimAt(SHEET.houseX-46, SHEET.centreY);
  if (name==='TAKEOUT') gold.length ? aimAt(gold[0].x, gold[0].y) : aimAt(SHEET.houseX, SHEET.centreY);
  beep(660,0.06,'triangle',0.03);
}
function launch(team, angle, weight, curl){
  const s = makeStone(team, SHEET.hackX, SHEET.centreY);
  const v = weightToSpeed(weight);
  s.vx = Math.cos(angle)*v; s.vy = Math.sin(angle)*v;
  s.spin = curl; s.moving = true; s.seed = (rng()*1e9)|0;
  G.guardSnapshot = G.stones.filter(o=>!o.out&&o.team!==team&&inFGZ(o))
    .map(o=>({stone:o,x:o.x,y:o.y}));
  G.stones.push(s); G.thrown = s; G.hitAny = false; G.trail = [];
  G.aiSweep = team==='GOLD' && G.shot==='TAKEOUT';
  G.phase = 'slide'; beep(220,0.18,'sine',0.05);
}
function finishSlide(){
  const s = G.thrown;
  // FGZ protection: opponent guard removed during first 4 stones -> restore, thrown removed
  if (fgzProtected(G.throwIdx)) {
    const removed = G.guardSnapshot.filter(g => g.stone.out);
    if (removed.length) {
      removed.forEach(g=>{ g.stone.out=false; g.stone.x=g.x; g.stone.y=g.y; g.stone.vx=0; g.stone.vy=0; });
      s.out = true;
      say('FGZ! Guard lawan tidak boleh di-takeout pada 4 batu pertama — batu dikembalikan.');
      beep(180,0.25,'square',0.04);
    }
  }
  if (!s.out && !G.hitAny && hogViolation(s)) {
    s.out = true; say('HOG LINE! Batu berhenti sebelum hog line jauh — diangkat.');
    beep(160,0.25,'square',0.04);
  }
  G.stones.forEach(o=>{ if (isOutOfSheet(o)) o.out=true; });
  G.thrown = null; G.throwIdx++;
  if (G.throwIdx >= 12) return finishEnd();
  G.shot='DRAW'; G.weight=SHOTS.DRAW.ideal;
  aimAt(SHEET.houseX-6, SHEET.centreY);
  if (turnTeam()==='GOLD'){ G.phase='aiwait'; G.aiT=1.0; } else G.phase='aim';
}
function finishEnd(){
  const r = scoreEnd(G.stones);
  G.endScores.push(r);
  if (r.team){ G.score[r.team]+=r.points; G.hammer = r.team==='TEAL'?'GOLD':'TEAL'; }
  G.phase='endscore'; G.endT=3.4;
  say(r.team ? `END ${G.end}: ${r.team} +${r.points} poin` : `END ${G.end}: blank, hammer tetap`);
  beep(r.team==='TEAL'?880:330, 0.3, 'triangle', 0.07);
}
function nextAfterEnd(){
  if (G.end>=4){
    G.mode='gameover';
    if (G.score.TEAL>G.best){ G.best=G.score.TEAL; localStorage.setItem('arus-es-best',String(G.best)); }
  } else { G.end++; startEnd(); }
}
function aiThrow(){
  const c = aiChoose(G.stones, rng);
  G.shot=c.shot; G.weight=Math.round(c.weight); G.curl=c.curl;
  aimAt(c.tx,c.ty);
  launch('GOLD', G.aimAngle, c.weight, c.curl);
}

// ---------- update ----------
function update(dt){
  G.time += dt;
  if (G.msgT>0) G.msgT-=dt;
  if (G.shake>0) G.shake=Math.max(0,G.shake-dt*3);
  if (G.mode!=='play' || G.frozen) return;
  if (G.phase==='charge'){
    G.weight += G.chargeDir*58*dt;
    if (G.weight>=100){G.weight=100;G.chargeDir=-1;}
    if (G.weight<=0){G.weight=0;G.chargeDir=1;}
  }
  if (G.phase==='aiwait'){ G.aiT-=dt; if (G.aiT<=0) aiThrow(); }
  if (G.phase==='endscore'){ G.endT-=dt; if (G.endT<=0) nextAfterEnd(); }
  if (G.phase==='slide'){
    const sub=4, sdt=dt/sub;
    for(let k=0;k<sub;k++){
      for (const s of G.stones){
        if (s.out||!s.moving) continue;
        const sweeping = s===G.thrown && ((s.team==='TEAL'&&G.sweeping) || (s.team==='GOLD'&&G.aiSweep));
        stepStone(s, sdt, { friction: sweeping?80:92, sweeping });
        if (sweeping && k===0) G.particles.push({x:s.x+26,y:s.y+(rng()-0.5)*30,vx:60,vy:(rng()-0.5)*40,life:0.4});
      }
      for(let i=0;i<G.stones.length;i++) for(let j=i+1;j<G.stones.length;j++){
        const a=G.stones[i], b=G.stones[j];
        if (a.out||b.out) continue;
        const before = Math.hypot(a.vx,a.vy)+Math.hypot(b.vx,b.vy);
        if (collide(a,b) && before>30){
          if (a===G.thrown||b===G.thrown) G.hitAny=true;
          G.shake=Math.min(1,before/500); beep(1200,0.07,'triangle',0.05);
          for(let p=0;p<8;p++) G.particles.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,
            vx:(rng()-0.5)*160,vy:(rng()-0.5)*160,life:0.35,star:true});
        }
      }
      G.stones.forEach(s=>{ if(!s.out&&isOutOfSheet(s)){s.out=true;s.moving=false;} });
    }
    if (G.thrown && !G.thrown.out) G.trail.push({x:G.thrown.x,y:G.thrown.y});
    if (G.trail.length>90) G.trail.shift();
    if (!G.stones.some(s=>!s.out&&s.moving)) finishSlide();
  }
  G.particles = G.particles.filter(p=>{ p.life-=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; return p.life>0; });
}

// ---------- drawing helpers ----------
function rr(x,y,w,h,r){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
function pill(x,y,text,bg,fg='#fff',size=15,align='center'){
  ctx.font=`800 ${size}px "Segoe UI",Arial`; const w=ctx.measureText(text).width+22;
  const px = align==='center'?x-w/2:align==='left'?x:x-w;
  rr(px,y-size*0.85,w,size*1.7,size*0.85); ctx.fillStyle=bg; ctx.fill();
  ctx.fillStyle=fg; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(text,px+w/2,y+1); return w;
}
function text(str,x,y,size,color,align='center',weight=800){
  ctx.font=`${weight} ${size}px "Segoe UI",Arial`; ctx.fillStyle=color;
  ctx.textAlign=align; ctx.textBaseline='middle'; ctx.fillText(str,x,y);
}
const crowdRng = mulberry32(777);
const crowd = Array.from({length:150},()=>({x:20+crowdRng()*1240,y:80+crowdRng()*24,
  c:['#f2b63c','#12b5a5','#e86a5e','#7fb3d9','#f4e3c1','#b388d9'][(crowdRng()*6)|0],r:5+crowdRng()*4,ph:crowdRng()*6.28}));
const iceMarks = (()=>{ const r=mulberry32(4242); return Array.from({length:150},()=>({
  x:SHEET.left+20+r()*(SHEET.right-SHEET.left-40), y:SHEET.top+14+r()*(SHEET.bottom-SHEET.top-28),
  len:26+r()*90, a:(r()-0.5)*0.24, al:0.05+r()*0.12 })); })();

function drawBackground(){
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#0d2c50'); g.addColorStop(0.55,'#0a2140'); g.addColorStop(1,'#061426');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  // crowd stand
  ctx.fillStyle='#123a63'; ctx.fillRect(0,56,W,52);
  for(const c of crowd){
    const bob = Math.sin(G.time*2.4+c.ph)*1.6;
    ctx.fillStyle=c.c; ctx.beginPath(); ctx.arc(c.x,c.y+bob,c.r,0,6.29); ctx.fill();
    ctx.fillStyle='rgba(255,220,190,.9)'; ctx.beginPath(); ctx.arc(c.x,c.y-6+bob,c.r*0.55,0,6.29); ctx.fill();
  }
  // string lights
  for(let s=0;s<4;s++){
    const x0=s*330-10, x1=x0+330;
    ctx.strokeStyle='rgba(255,255,255,.28)'; ctx.lineWidth=2; ctx.beginPath();
    ctx.moveTo(x0,58); ctx.quadraticCurveTo((x0+x1)/2,84,x1,58); ctx.stroke();
    for(let i=1;i<10;i++){
      const t=i/10, x=(1-t)*(1-t)*x0+2*(1-t)*t*(x0+x1)/2+t*t*x1;
      const y=(1-t)*(1-t)*58+2*(1-t)*t*84+t*t*58;
      ctx.fillStyle=i%2?'#ffd76a':'#7fe7dc';
      ctx.shadowColor=ctx.fillStyle; ctx.shadowBlur=9;
      ctx.beginPath(); ctx.arc(x,y+4,3.6,0,6.29); ctx.fill(); ctx.shadowBlur=0;
    }
  }
  drawPine(38,150,1.05); drawPine(1246,150,1.05); drawPine(30,520,0.8); drawPine(1254,520,0.8);
}
function drawPine(x,y,s){
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
  ctx.fillStyle='#5b3a24'; ctx.fillRect(-4,26,8,20);
  for(let i=0;i<3;i++){
    ctx.fillStyle=['#14532d','#1b6b3a','#23854a'][i];
    ctx.beginPath(); ctx.moveTo(0,-52+i*26); ctx.lineTo(26-i*4,8+i*24); ctx.lineTo(-26+i*4,8+i*24);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle='rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(0,-52,6,0,6.29); ctx.fill();
  ctx.restore();
}

function drawSheet(){
  const {left,right,top,bottom,houseX,houseY,houseR,hogNearX,hogFarX,teeX,backX,centreY}=SHEET;
  ctx.save();
  ctx.shadowColor='rgba(0,0,0,.45)'; ctx.shadowBlur=24; ctx.shadowOffsetY=8;
  rr(left,top,right-left,bottom-top,26);
  const g=ctx.createLinearGradient(left,top,right,bottom);
  g.addColorStop(0,'#eaf6fc'); g.addColorStop(0.5,'#d7ecf7'); g.addColorStop(1,'#c3e2f2');
  ctx.fillStyle=g; ctx.fill(); ctx.shadowBlur=0; ctx.shadowOffsetY=0;
  ctx.clip();
  // ice scratches + sheen
  ctx.lineWidth=1.4;
  for(const m of iceMarks){
    ctx.strokeStyle=`rgba(255,255,255,${m.al+0.12})`; ctx.beginPath();
    ctx.moveTo(m.x,m.y); ctx.lineTo(m.x+Math.cos(m.a)*m.len,m.y+Math.sin(m.a)*m.len); ctx.stroke();
  }
  const sheen=ctx.createLinearGradient(left,top,right,bottom);
  sheen.addColorStop(0.32,'rgba(255,255,255,0)'); sheen.addColorStop(0.46,'rgba(255,255,255,.34)');
  sheen.addColorStop(0.6,'rgba(255,255,255,0)');
  ctx.fillStyle=sheen; ctx.fillRect(left,top,right-left,bottom-top);
  // FGZ tint (hog far -> tee, house drawn over it)
  ctx.fillStyle='rgba(242,182,60,.30)'; ctx.fillRect(hogFarX,top,teeX-hogFarX,bottom-top);
  ctx.strokeStyle='rgba(201,138,29,.55)'; ctx.lineWidth=2; ctx.setLineDash([8,7]);
  ctx.strokeRect(hogFarX+3,top+3,teeX-hogFarX-6,bottom-top-6); ctx.setLineDash([]);
  // centre / tee / back lines
  ctx.strokeStyle='rgba(16,40,63,.35)'; ctx.lineWidth=2; ctx.setLineDash([12,9]);
  ctx.beginPath(); ctx.moveTo(left+14,centreY); ctx.lineTo(right-14,centreY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(teeX,top+10); ctx.lineTo(teeX,bottom-10); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle='rgba(16,40,63,.5)'; ctx.lineWidth=3;
  ctx.beginPath(); ctx.moveTo(backX,top+10); ctx.lineTo(backX,bottom-10); ctx.stroke();
  // house rings (glossy) — standard order: blue outer, white, red, white button ring, blue centre
  const rings=[[houseR,'#1c6fb8'],[houseR*0.68,'#ffffff'],[houseR*0.42,COL.red],[houseR*0.2,'#ffffff'],[15,'#1c6fb8']];
  for(const [r,c] of rings){
    ctx.beginPath(); ctx.arc(houseX,houseY,r,0,6.29); ctx.fillStyle=c; ctx.fill();
    ctx.strokeStyle='rgba(16,40,63,.18)'; ctx.lineWidth=1.5; ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(houseX-46,houseY-62,72,26,-0.5,0,6.29);
  ctx.fillStyle='rgba(255,255,255,.28)'; ctx.fill();
  // hack
  ctx.fillStyle='#33475e'; rr(SHEET.hackX-26,centreY-16,12,32,4); ctx.fill();
  // hog lines — thick red, labelled
  for(const hx of [hogNearX,hogFarX]){
    ctx.fillStyle=COL.red; ctx.fillRect(hx-4,top+8,8,bottom-top-16);
    ctx.save(); ctx.translate(hx+22,bottom-86); ctx.rotate(-Math.PI/2);
    pill(0,0,'HOG LINE',COL.red,'#fff',14); ctx.restore();
  }
  ctx.restore();
  // labels outside clip so pills are never cut
  pill((hogFarX+teeX)/2, top+26, 'FREE GUARD ZONE', '#c98a1d', '#fff', 17);
  // BUTTON label hugs the house edge; dashed leader points at the button centre.
  // Drawn with the sheet, so stones slide over it instead of being covered by it.
  ctx.lineCap='round';
  ctx.strokeStyle='rgba(255,255,255,.85)'; ctx.lineWidth=5;
  ctx.beginPath(); ctx.moveTo(houseX,houseY+38); ctx.lineTo(houseX,bottom-58); ctx.stroke();
  ctx.strokeStyle=COL.red; ctx.lineWidth=2.5; ctx.setLineDash([7,6]);
  ctx.beginPath(); ctx.moveTo(houseX,houseY+38); ctx.lineTo(houseX,bottom-58); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(houseX,houseY+38,6,0,6.29); ctx.fill();
  ctx.fillStyle=COL.red; ctx.beginPath(); ctx.arc(houseX,houseY+38,4,0,6.29); ctx.fill();
  pill(houseX, bottom-44, 'BUTTON', COL.red, '#fff', 13.5);
  text('TEE LINE', teeX+10, top+26, 12, 'rgba(16,40,63,.65)', 'left', 700);
  ctx.save(); ctx.translate(backX+17,centreY); ctx.rotate(-Math.PI/2);
  text('BACK LINE',0,0,11.5,'rgba(16,40,63,.6)','center',700); ctx.restore();
  rr(left,top,right-left,bottom-top,26);
  ctx.strokeStyle='rgba(255,255,255,.65)'; ctx.lineWidth=3; ctx.stroke();
}

// Character with joined joints: hip->knee->shoe, shoulder->elbow->hand, asymmetric living pose.
function limb(x1,y1,x2,y2,x3,y3,w,color){
  ctx.strokeStyle=color; ctx.lineWidth=w; ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.lineTo(x3,y3); ctx.stroke();
  ctx.fillStyle=color;
  for(const [x,y] of [[x1,y1],[x2,y2]]){ ctx.beginPath(); ctx.arc(x,y,w*0.52,0,6.29); ctx.fill(); }
}
function shoe(x,y,dir,color){
  ctx.fillStyle=color; ctx.beginPath();
  ctx.moveTo(x-11*dir,y); ctx.quadraticCurveTo(x+2*dir,y-9,x+15*dir,y-3);
  ctx.quadraticCurveTo(x+17*dir,y+2,x+10*dir,y+3); ctx.lineTo(x-11*dir,y+3);
  ctx.closePath(); ctx.fill();
}
function person(x,y,s,team,pose){
  const main = team==='TEAL'?COL.teal:COL.gold, dark = team==='TEAL'?COL.tealD:COL.goldD;
  const skin='#f2c49b', pants='#22364f';
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
  ctx.fillStyle='rgba(16,40,63,.22)'; ctx.beginPath(); ctx.ellipse(2,58,34,8,0,0,6.29); ctx.fill();
  const bob = Math.sin(G.time*2.2+x)*1.2;
  if (pose==='throw'){           // delivery lunge: trailing leg bent, foot planted inside the sheet
    limb(-2,18,-24,38,-38,52,13,pants); shoe(-41,54,-1,'#fff');
    limb(2,18,22,36,16,54,13,pants);    shoe(18,56,1,dark);
    ctx.fillStyle=main; rr(-16,-26+bob*0.3,34,50,14); ctx.fill();
    ctx.fillStyle=dark; rr(-16,8,34,9,4); ctx.fill();
    limb(12,-16+bob*0.3,30,-4,40,7,11,main);             // reaching arm to stone
    limb(-12,-14+bob*0.3,-30,2,-40,-14,11,main);         // counter-balance arm
    ctx.fillStyle=skin; ctx.beginPath(); ctx.arc(42,8,7,0,6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(-41,-16,7,0,6.29); ctx.fill();
    head(2,-40+bob*0.3,main,skin);
  } else if (pose==='sweep'){    // leaning over broom, both hands on shaft
    limb(-4,20,-20,40,-24,56,13,pants); shoe(-26,58,1,'#fff');
    limb(6,20,20,38,30,54,13,pants);    shoe(33,56,1,dark);
    ctx.save(); ctx.rotate(0.34);
    ctx.fillStyle=main; rr(-16,-30,34,54,14); ctx.fill();
    ctx.fillStyle=dark; rr(-16,6,34,9,4); ctx.fill();
    head(2,-44,main,skin); ctx.restore();
    limb(16,-8,34,8,50,26,11,main);
    limb(2,-2,22,16,42,34,11,main);
    ctx.fillStyle=skin; ctx.beginPath(); ctx.arc(50,26,7,0,6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(42,34,7,0,6.29); ctx.fill();
    ctx.strokeStyle='#8a5a2b'; ctx.lineWidth=6; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(38,18); ctx.lineTo(76,58); ctx.stroke();
    ctx.fillStyle=dark; rr(62,50,34,13,5); ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.8)'; ctx.lineWidth=2;
    for(let i=0;i<5;i++){ ctx.beginPath(); ctx.moveTo(66+i*7,63); ctx.lineTo(64+i*7,70); ctx.stroke(); }
  } else {                        // skip standing, broom upright, pointing hand
    limb(-6,20,-14,40,-15,56,13,pants); shoe(-14,58,1,'#fff');
    limb(8,20,16,38,24,54,13,pants);    shoe(27,56,1,dark);
    ctx.fillStyle=main; rr(-17,-30+bob*0.4,36,54,14); ctx.fill();
    ctx.fillStyle=dark; rr(-17,6,36,9,4); ctx.fill();
    limb(14,-18+bob*0.4,34,-26,48,-40,11,main);          // pointing arm
    limb(-14,-16+bob*0.4,-26,0,-22,18,11,main);
    ctx.fillStyle=skin; ctx.beginPath(); ctx.arc(49,-41,7,0,6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(-22,20,7,0,6.29); ctx.fill();
    ctx.strokeStyle='#8a5a2b'; ctx.lineWidth=6; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(-24,-6); ctx.lineTo(-28,54); ctx.stroke();
    ctx.fillStyle=dark; rr(-42,48,30,12,5); ctx.fill();
    head(1,-46+bob*0.4,main,skin);
  }
  ctx.restore();
}
function head(x,y,main,skin){
  ctx.fillStyle=skin; ctx.beginPath(); ctx.arc(x,y,15,0,6.29); ctx.fill();
  ctx.fillStyle=main; ctx.beginPath(); ctx.arc(x,y-3,15.5,Math.PI,6.29); ctx.fill();   // cap
  ctx.fillRect(x+6,y-6,16,5);                                                            // brim
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(x,y-18,5,0,6.29); ctx.fill();          // pompom
  ctx.fillStyle=COL.red; rr(x-13,y+11,26,8,4); ctx.fill();                               // scarf
  ctx.fillStyle=COL.ink;
  ctx.beginPath(); ctx.arc(x+6,y+1,2.1,0,6.29); ctx.fill();
  ctx.strokeStyle=COL.ink; ctx.lineWidth=1.8;
  ctx.beginPath(); ctx.arc(x+5,y+5,5,0.25,1.7); ctx.stroke();
}

function drawStone(s, hero=false){
  const main = s.team==='TEAL'?COL.teal:COL.gold;
  ctx.save(); ctx.translate(s.x,s.y);
  ctx.fillStyle='rgba(16,40,63,.30)';
  ctx.beginPath(); ctx.ellipse(4,s.r*0.78,s.r*1.02,s.r*0.34,0,0,6.29); ctx.fill();
  const g=ctx.createRadialGradient(-7,-9,4,0,0,s.r+4);
  g.addColorStop(0,'#9fb2c4'); g.addColorStop(0.55,'#5d7186'); g.addColorStop(1,'#33475e');
  ctx.beginPath(); ctx.arc(0,0,s.r,0,6.29); ctx.fillStyle=g; ctx.fill();
  // granite speckle (deterministic per stone)
  const r=mulberry32(s.seed||1234);
  for(let i=0;i<26;i++){
    const a=r()*6.28, d=r()*(s.r-4);
    ctx.fillStyle=r()>0.5?'rgba(255,255,255,.5)':'rgba(10,25,40,.45)';
    ctx.beginPath(); ctx.arc(Math.cos(a)*d,Math.sin(a)*d,1.5,0,6.29); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0,0,s.r*0.62,0,6.29); ctx.fillStyle=main; ctx.fill();
  ctx.beginPath(); ctx.arc(0,0,s.r*0.62,0,6.29);
  ctx.strokeStyle='rgba(255,255,255,.75)'; ctx.lineWidth=2.5; ctx.stroke();
  // rotating handle — this is the visible spin
  ctx.save(); ctx.rotate(s.angle);
  ctx.fillStyle='#eef6fb'; rr(-s.r*0.52,-5,s.r*1.04,10,5); ctx.fill();
  ctx.fillStyle=main; ctx.beginPath(); ctx.arc(s.r*0.52,0,6.5,0,6.29); ctx.fill();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(-s.r*0.52,0,4,0,6.29); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(-8,-11,9,4.5,-0.6,0,6.29);
  ctx.fillStyle='rgba(255,255,255,.55)'; ctx.fill();
  ctx.restore();
  if (hero) drawRotation(s);
}
function drawRotation(s){
  const dir = s.spin>=0?1:-1;
  const deg = Math.round(Math.abs(s.spin)*195);
  ctx.save(); ctx.translate(s.x,s.y);
  ctx.strokeStyle=COL.red; ctx.lineWidth=5; ctx.lineCap='round';
  ctx.beginPath(); ctx.arc(0,0,s.r+13,-0.4,2.5,dir<0); ctx.stroke();
  const ea = dir>0?2.5:-0.4;
  const ex=Math.cos(ea)*(s.r+13), ey=Math.sin(ea)*(s.r+13);
  ctx.fillStyle=COL.red; ctx.save(); ctx.translate(ex,ey); ctx.rotate(ea+(dir>0?1.35:-1.35+Math.PI));
  ctx.beginPath(); ctx.moveTo(11,0); ctx.lineTo(-7,-8); ctx.lineTo(-7,8); ctx.closePath(); ctx.fill();
  ctx.restore(); ctx.restore();
  // near the hack the label shifts up-right so it never covers the thrower's face
  const lx = s.x<260 ? s.x+34 : s.x;
  const ly = s.x<260 ? s.y-s.r-58 : s.y-s.r-40;
  pill(lx, ly, `ROTASI ${dir>0?'↻':'↺'} ${deg}°/s`, COL.red, '#fff', 16);
}

function drawHUD(){
  ctx.fillStyle='rgba(6,20,38,.92)'; ctx.fillRect(0,0,W,56);
  text('ARUS ES · FESTIVAL CURLING', 22, 29, 19, '#fff', 'left');
  // score centre
  pill(560,28,`TEAL ${G.score.TEAL}`,COL.tealD,'#fff',19);
  text('—',640,29,20,'#9fc6dd');
  pill(720,28,`GOLD ${G.score.GOLD}`,COL.goldD,'#fff',19);
  text(`END ${G.end}/4 · HAMMER ${G.hammer}`, 640, 49, 12.5, '#9fc6dd');
  // remaining stones pips
  for(const [team,x0] of [['TEAL',392],['GOLD',846]]){
    const used=G.stones.filter(s=>s.team===team).length;
    for(let i=0;i<6;i++){
      ctx.beginPath(); ctx.arc(x0+i*17,28,6.5,0,6.29);
      ctx.fillStyle=i<used?'rgba(255,255,255,.22)':(team==='TEAL'?COL.teal:COL.gold); ctx.fill();
    }
  }
  const phaseTxt = G.mode==='menu'?'MENU':G.phase==='aim'?'GILIRANMU — BIDIK':
    G.phase==='charge'?'TAHAN… LEPAS = LEMPAR':G.phase==='slide'?'BATU MELUNCUR':
    G.phase==='aiwait'?'GOLD BERSIAP':'END SELESAI';
  pill(1258,28,phaseTxt,'#17456e','#cfe9f7',14,'right');
}

const BTNS = Object.keys(SHOTS).map((name,i)=>({name,x:24+i*146,y:596,w:134,h:92}));
function drawBottomUI(){
  ctx.fillStyle='rgba(6,20,38,.94)'; ctx.fillRect(0,576,W,144);
  ctx.fillStyle='rgba(255,255,255,.14)'; ctx.fillRect(0,576,W,2);
  for(const b of BTNS){
    const active=G.shot===b.name;
    rr(b.x,b.y,b.w,b.h,14);
    ctx.fillStyle=active?COL.teal:'#16395e'; ctx.fill();
    ctx.strokeStyle=active?'#a7f3ea':'rgba(255,255,255,.25)'; ctx.lineWidth=active?3:1.5; ctx.stroke();
    text(SHOTS[b.name].key,b.x+18,b.y+22,15,active?'#063b36':'#9fc6dd','left');
    text(b.name,b.x+b.w/2,b.y+38,20,'#fff');
    text(SHOTS[b.name].desc,b.x+b.w/2,b.y+64,12.5,active?'#e6fffa':'#9fc6dd','center',600);
  }
  // ---- big weight gauge (right, roomy) ----
  const gx=640, gw=616, gy=640;
  text('WEIGHT', gx, 604, 15, '#9fc6dd', 'left');
  const curlArrow=G.curl>=0?'↻':'↺';
  pill(gx+168,604,`CURL ${curlArrow} ${G.curl>=0?'+':''}${G.curl.toFixed(1)} · A/D`,'#17456e','#cfe9f7',13.5);
  text(`${Math.round(G.weight)}%`, gx+gw, 606, 34, '#fff', 'right');
  // Non-linear gauge scale: GUARD 0-75 / DRAW 75-90 / TAKEOUT 90-100 each get
  // ~1/3 of the bar so every zone label stays readable. Zones, ideal bracket
  // and marker all use this same map, so positions stay consistent.
  const gaugeX = w => {
    const pts=[[0,0],[75,0.34],[90,0.67],[100,1]];
    for(let i=1;i<pts.length;i++){
      const [w1,f1]=pts[i-1], [w2,f2]=pts[i];
      if(w<=w2) return gx+gw*(f1+(f2-f1)*(w-w1)/(w2-w1));
    }
    return gx+gw;
  };
  const zones=[[0,75,'#b57f16','GUARD'],[75,90,COL.teal,'DRAW'],[90,100,COL.red,'TAKEOUT']];
  rr(gx,gy,gw,30,9); ctx.fillStyle='#0d2c50'; ctx.fill();
  for(const [lo,hi,c,label] of zones){
    const zx=gaugeX(lo), zw=gaugeX(hi)-zx;
    ctx.fillStyle=c; ctx.globalAlpha=0.88;
    rr(zx+2,gy+3,zw-4,24,7); ctx.fill(); ctx.globalAlpha=1;
    text(label,zx+zw/2,gy+15,14.5,'#fff');
  }
  // ideal range of the selected shot = bracket ABOVE the gauge, never over labels
  const sh=SHOTS[G.shot];
  const ix=gaugeX(sh.lo), ix2=gaugeX(sh.hi);
  ctx.strokeStyle='#ffd76a'; ctx.lineWidth=3.5; ctx.lineCap='round';
  ctx.shadowColor='#ffd76a'; ctx.shadowBlur=8;
  ctx.beginPath();
  ctx.moveTo(ix,gy-7); ctx.lineTo(ix,gy-17); ctx.lineTo(ix2,gy-17); ctx.lineTo(ix2,gy-7);
  ctx.stroke(); ctx.shadowBlur=0;
  text(`IDEAL ${G.shot}`, Math.max(gx+56,Math.min((ix+ix2)/2,gx+gw-56)), gy+48, 13, '#ffd76a');
  // marker: triangle above the gauge + edge ticks inside (label row stays clear)
  const mx=gaugeX(Math.max(0,Math.min(100,G.weight)));
  ctx.fillStyle='#fff'; ctx.strokeStyle=COL.ink; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(mx,gy-3); ctx.lineTo(mx-9,gy-15); ctx.lineTo(mx+9,gy-15);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillRect(mx-2.5,gy+2,5,6); ctx.strokeRect(mx-2.5,gy+2,5,6);
  ctx.fillRect(mx-2.5,gy+22,5,6); ctx.strokeRect(mx-2.5,gy+22,5,6);
}

function drawAim(){
  if (G.phase!=='aim'&&G.phase!=='charge') return;
  if (turnTeam()!=='TEAL') return;
  const pts=predictPath(SHEET.hackX,SHEET.centreY,G.aimAngle,Math.max(G.weight,30),G.curl);
  pts.forEach((p,i)=>{
    ctx.beginPath(); ctx.arc(p.x,p.y,i%3===0?5:3.4,0,6.29);
    ctx.fillStyle=i%3===0?'rgba(216,58,52,.95)':'rgba(255,255,255,.9)'; ctx.fill();
  });
  const end=pts[pts.length-1];
  ctx.strokeStyle=COL.red; ctx.lineWidth=3.5;
  ctx.beginPath(); ctx.arc(end.x,end.y,17,0,6.29); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(end.x-24,end.y); ctx.lineTo(end.x+24,end.y);
  ctx.moveTo(end.x,end.y-24); ctx.lineTo(end.x,end.y+24); ctx.stroke();
  drawStone({team:'TEAL',x:SHEET.hackX,y:SHEET.centreY,r:SHEET.stoneR,angle:G.curl*1.2,spin:G.curl,seed:99},true);
}

function drawActors(){
  const sliding=G.phase==='slide'&&G.thrown&&!G.thrown.out;
  const team=turnTeam();
  // skips by the house
  person(1146,196,0.92,'TEAL','skip');
  person(1146,478,0.92,'GOLD','skip');
  if (sliding){
    const s=G.thrown;
    const sx=Math.max(134,s.x-86);   // sweepers never slide off the sheet edge
    person(sx,s.y-78,0.95,s.team,'sweep');
    person(sx,s.y+82,0.95,s.team,'sweep');
    person(138,SHEET.centreY-6,1.05,s.team,'throw');
  } else {
    person(138,SHEET.centreY-6,1.08,team,'throw');
    person(222,SHEET.centreY-98,0.95,team,'sweep');
    person(222,SHEET.centreY+104,0.95,team,'sweep');
  }
}

function panel(x,y,w,h){
  ctx.fillStyle='rgba(6,20,38,.9)'; rr(x,y,w,h,20); ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.3)'; ctx.lineWidth=2; ctx.stroke();
}
function drawOverlays(){
  if (G.msg && G.msgT>0 && G.mode==='play' && G.phase!=='endscore')
    pill(640,552,G.msg,'rgba(10,40,70,.92)','#fff',16);
  if (G.phase==='endscore' && G.mode==='play'){
    const r=G.endScores[G.endScores.length-1]||{team:null,points:0};
    panel(320,206,480,272);
    text(`END ${G.end} SELESAI`,560,252,32,'#fff');
    text(r.team?`${r.team} +${r.points} POIN`:'BLANK — TANPA POIN',560,300,29,
      r.team==='TEAL'?COL.teal:r.team==='GOLD'?COL.gold:'#cfe9f7');
    text(`TEAL ${G.score.TEAL} — ${G.score.GOLD} GOLD`,560,348,25,'#fff');
    text(G.end>=4?'Klik / SPACE untuk hasil akhir':`Hammer berikutnya: ${G.hammer}`,560,392,17,'#9fc6dd','center',600);
    text('Batu terdekat BUTTON yang menghitung poin',560,434,14.5,'#9fc6dd','center',600);
  }
  if (G.mode==='menu'){
    ctx.fillStyle='rgba(4,14,28,.55)'; ctx.fillRect(0,0,W,H);
    panel(340,150,600,420);
    text('ARUS ES',640,222,64,'#fff');
    text('FESTIVAL CURLING',640,272,26,COL.gold);
    text('4 ends · 6 batu/tim · hammer batu terakhir',640,318,18,'#cfe9f7','center',600);
    text('Mouse bidik · A/D curl · tahan SPACE weight, lepas lempar',640,356,17,'#cfe9f7','center',600);
    text('1-4 shot · SHIFT sweeping · P pause · H help · M mute',640,386,17,'#cfe9f7','center',600);
    if (G.best) text(`Skor terbaikmu: ${G.best}`,640,422,16,'#9fc6dd','center',600);
    rr(500,452,280,64,16); ctx.fillStyle=COL.teal; ctx.fill();
    text('▶  MULAI MAIN',640,485,26,'#063b36');
  }
  if (G.mode==='pause'||G.mode==='help'){
    ctx.fillStyle='rgba(4,14,28,.55)'; ctx.fillRect(0,0,W,H);
    panel(360,170,560,380);
    text(G.mode==='pause'?'PAUSE':'CARA MAIN',640,228,38,'#fff');
    const lines=['Mouse — arah bidik (garis titik melengkung = curl)',
      'A / D — atur curl & rotasi batu','Tahan SPACE — weight naik-turun, lepas = lempar',
      '1 DRAW · 2 GUARD · 3 FREEZE · 4 TAKEOUT',
      'SHIFT saat batu jalan — sweeping (lebih jauh, lebih lurus)',
      'Batu berhenti sebelum HOG LINE jauh diangkat',
      'Guard di FREE GUARD ZONE aman dari takeout (4 batu pertama)',
      'P/Esc lanjut · M mute'];
    lines.forEach((l,i)=>text(l,640,282+i*32,17,'#cfe9f7','center',600));
  }
  if (G.mode==='gameover'){
    ctx.fillStyle='rgba(4,14,28,.55)'; ctx.fillRect(0,0,W,H);
    panel(340,170,600,380);
    const win=G.score.TEAL>G.score.GOLD, draw=G.score.TEAL===G.score.GOLD;
    text(draw?'SERI!':win?'🏆 TEAL MENANG!':'GOLD MENANG',640,248,46,'#fff');
    text(`TEAL ${G.score.TEAL} — ${G.score.GOLD} GOLD`,640,312,34,COL.gold);
    text('Per end: '+G.endScores.map(r=>r.team?`${r.team[0]}+${r.points}`:'0').join(' · '),640,362,18,'#cfe9f7','center',600);
    text(`Skor terbaik: ${G.best}`,640,400,17,'#9fc6dd','center',600);
    rr(500,436,280,62,16); ctx.fillStyle=COL.teal; ctx.fill();
    text('↻  MAIN LAGI',640,468,25,'#063b36');
  }
}

function draw(){
  ctx.save();
  if (G.shake>0) ctx.translate((rng()-0.5)*G.shake*7,(rng()-0.5)*G.shake*7);
  drawBackground();
  drawSheet();
  // sweep trail
  if (G.trail.length>1){
    ctx.strokeStyle='rgba(18,181,165,.32)'; ctx.lineWidth=10; ctx.lineCap='round';
    ctx.beginPath(); G.trail.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.stroke();
  }
  drawAim();
  for (const s of G.stones) if (!s.out) drawStone(s, s===G.thrown&&G.phase==='slide');
  // brush particles
  for (const p of G.particles){
    ctx.fillStyle=p.star?'rgba(255,215,106,.95)':'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(p.x,p.y,p.star?4:3,0,6.29); ctx.fill();
  }
  drawActors();
  if (G.phase==='slide'&&G.thrown&&!G.thrown.out) drawRotation(G.thrown);
  if ((G.phase==='aim'||G.phase==='charge')&&turnTeam()==='TEAL'){
    // aim stone redrawn over the thrower so the hero stone is never hidden
    drawStone({team:'TEAL',x:SHEET.hackX,y:SHEET.centreY,r:SHEET.stoneR,angle:G.curl*1.2,spin:G.curl,seed:99});
    drawRotation({x:SHEET.hackX,y:SHEET.centreY,r:SHEET.stoneR,spin:G.curl});
  }
  ctx.restore();
  drawHUD();
  drawBottomUI();
  drawOverlays();
}

// ---------- input ----------
const keys={};
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase(); keys[k]=true;
  if (k===' ') e.preventDefault();
  if (G.mode==='menu'&&(k===' '||k==='enter')){ G.mode='play'; resetMatch(); return; }
  if (G.mode==='gameover'&&(k===' '||k==='enter'||k==='r')){ G.mode='play'; resetMatch(); return; }
  if (k==='m'){ G.muted=!G.muted; say(G.muted?'Suara mati (M)':'Suara nyala (M)',1.6); return; }
  if (k==='p'||k==='escape'){
    if (G.mode==='play') G.mode='pause'; else if (G.mode==='pause'||G.mode==='help') G.mode='play';
    return;
  }
  if (k==='h'){ G.mode = G.mode==='help'?'play':'help'; return; }
  if (G.mode!=='play') return;
  if (k==='shift') G.sweeping=true;
  if (k==='a') G.curl=Math.max(-1,+(G.curl-0.15).toFixed(2));
  if (k==='d') G.curl=Math.min(1,+(G.curl+0.15).toFixed(2));
  const shotByKey={'1':'DRAW','2':'GUARD','3':'FREEZE','4':'TAKEOUT'};
  if (shotByKey[k]&&G.phase==='aim') selectShot(shotByKey[k]);
  if (k===' '&&G.phase==='aim'&&turnTeam()==='TEAL'&&!e.repeat){
    G.phase='charge'; G.weight=0; G.chargeDir=1;
  }
  if (k===' '&&G.phase==='endscore'){ G.endT=0; nextAfterEnd(); }
});
addEventListener('keyup',e=>{
  const k=e.key.toLowerCase(); keys[k]=false;
  if (k==='shift') G.sweeping=false;
  if (k===' '&&G.mode==='play'&&G.phase==='charge'){
    launch('TEAL',G.aimAngle,G.weight,G.curl);
  }
});
function canvasPos(e){
  const r=cv.getBoundingClientRect();
  return {x:(e.clientX-r.left)*W/r.width, y:(e.clientY-r.top)*H/r.height};
}
cv.addEventListener('mousemove',e=>{
  const p=canvasPos(e); G.mouse=p;
  if (G.mode==='play'&&(G.phase==='aim'||G.phase==='charge')&&turnTeam()==='TEAL'&&p.x>200&&p.y<576)
    aimAt(p.x,p.y);
});
cv.addEventListener('click',e=>{
  const p=canvasPos(e);
  if (G.mode==='menu'||G.mode==='gameover'){ G.mode='play'; resetMatch(); return; }
  if (G.mode!=='play') return;
  for(const b of BTNS)
    if (p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h&&G.phase==='aim') selectShot(b.name);
  if (G.phase==='endscore'){ G.endT=0; nextAfterEnd(); }
});

// ---------- screenshot scenes (real game state, frozen) ----------
function stoneAt(team,x,y,angle=0.6,spin=0){
  const s=makeStone(team,x,y); s.angle=angle; s.spin=spin; s.seed=(x*7+y*13)|0;
  G.stones.push(s); return s;
}
function setupScene(name){
  G.mode='play'; G.end=2; G.score={TEAL:3,GOLD:2}; G.hammer='GOLD'; G.msg=''; G.msgT=0;
  if (name==='cover'){
    G.phase='slide'; G.shot='DRAW'; G.weight=82; G.curl=0.65; G.throwIdx=7;
    stoneAt('GOLD',905,300,1.9); stoneAt('TEAL',985,392,0.4); stoneAt('GOLD',1046,306,2.6);
    stoneAt('TEAL',1072,382,1.1); stoneAt('GOLD',968,428,0.2); stoneAt('TEAL',1118,322,2.2);
    const hero=stoneAt('TEAL',618,296,2.35,0.65); hero.moving=true; G.thrown=hero;
    G.trail=Array.from({length:26},(_,i)=>({x:618-i*13,y:296+Math.sin(i*0.32)*7+i*0.55}));
    for(let i=0;i<14;i++) G.particles.push({x:652+rng()*36,y:272+rng()*52,vx:0,vy:0,life:9});
  } else if (name==='aim'){
    G.phase='aim'; G.shot='DRAW'; G.weight=82; G.curl=0.7; G.throwIdx=4;
    stoneAt('GOLD',900,318,1.4); stoneAt('TEAL',1006,386,0.5); stoneAt('GOLD',1058,300,2.4);
    aimAt(SHEET.houseX-10,SHEET.centreY-40);
  } else if (name==='takeout'){
    G.phase='slide'; G.shot='TAKEOUT'; G.weight=96; G.curl=-0.45; G.throwIdx=9;
    stoneAt('TEAL',1002,402,0.7); stoneAt('GOLD',1096,402,2.1); stoneAt('TEAL',940,300,1.2);
    const hit=stoneAt('GOLD',992,326,1.8,-0.2);
    const hero=stoneAt('TEAL',950,340,4.1,-0.45); hero.moving=true; G.thrown=hero;
    G.trail=Array.from({length:22},(_,i)=>({x:950-i*15,y:340+i*0.8}));
    for(let i=0;i<12;i++) G.particles.push({x:971+(rng()-0.5)*56,y:333+(rng()-0.5)*56,vx:0,vy:0,life:9,star:true});
  } else if (name==='score'){
    G.phase='endscore'; G.shot='DRAW'; G.weight=82; G.curl=0.4; G.throwIdx=12;
    G.end=2; G.score={TEAL:5,GOLD:2}; G.hammer='GOLD';
    G.endScores=[{team:'TEAL',points:3},{team:'TEAL',points:2}];
    stoneAt('TEAL',1022,332,0.5); stoneAt('TEAL',1066,372,1.6); stoneAt('GOLD',968,300,2.3);
    stoneAt('GOLD',1108,318,0.9); stoneAt('TEAL',902,352,2.0); stoneAt('GOLD',1052,436,1.3);
  }
}
if (SCENE) setupScene(SCENE);

// ---------- loop ----------
let last=performance.now();
function frame(now){
  const dt=Math.min(0.05,(now-last)/1000); last=now;
  update(dt); draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__arusEs = G; // for headless verification
