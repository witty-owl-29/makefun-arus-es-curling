import { HOUSE, HACK, SHOT_CALLS, STONES_PER_TEAM, TOTAL_ENDS, clamp } from "./config.js";
import { makeStone, stepPhysics, anyStoneMoving, simulatePath, stoneSpeed } from "./physics.js";
import { chooseAiShot, scoreEnd } from "./ai.js";
import { drawArena, drawSheet, drawTrail, drawStone, drawPlayer, drawHud, drawAim, drawBanner } from "./render.js";
import { unlockAudio, playThrow, playHit, playScore, playSweep } from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shotMode = Number(params.get("shot") || 0);
const state = {
  stones: [], end: 1, score: [0, 0], hammer: 0, turnTeam: 1,
  remaining: [STONES_PER_TEAM, STONES_PER_TEAM], phase: "aim",
  aim: { x: HOUSE.x, y: HOUSE.y }, angle: 0, weight: SHOT_CALLS.draw.weight,
  spin: 1, call: "draw", charging: false, chargeDir: 1, sweeping: false,
  message: "Aim with the mouse • hold SPACE for weight • release to throw",
  banner: "", bannerSub: "", bannerUntil: 0, aiAt: 0, mouse: { x: 900, y: 362, lastX: 900, speed: 0 },
  paused: false, over: false, counting: [], time: 0, sweepSoundAt: 0
};

function resetEnd(keepScore = true) {
  state.stones = []; state.remaining = [STONES_PER_TEAM, STONES_PER_TEAM];
  state.turnTeam = 1 - state.hammer; state.phase = "aim"; state.counting = [];
  state.message = state.turnTeam === 0 ? "Your stone — call the shot, set the weight" : "GOLD throws first this end";
  if (!keepScore) { state.score = [0, 0]; state.end = 1; state.hammer = 0; }
  placeReadyStone();
  if (state.turnTeam === 1 && !shotMode) state.aiAt = performance.now() + 900;
}
function placeReadyStone() {
  state.stones = state.stones.filter((s) => s.thrown);
  if (state.remaining[state.turnTeam] > 0) state.stones.push(makeStone(state.turnTeam, HACK.x, HACK.y));
}
function setCall(call) {
  state.call = call; state.weight = SHOT_CALLS[call].weight;
  state.aim = { ...SHOT_CALLS[call].target };
  document.querySelectorAll(".call").forEach((b) => b.classList.toggle("active", b.dataset.call === call));
  state.message = `${call.toUpperCase()} called — adjust aim, A/D curl, hold SPACE`;
}
function throwStone(team, angle, weight, spin) {
  const stone = state.stones.find((s) => !s.thrown && s.team === team);
  if (!stone || state.remaining[team] <= 0) return;
  const speed = 225 + weight * 305;
  stone.x = HACK.x; stone.y = HACK.y; stone.vx = Math.cos(angle) * speed; stone.vy = Math.sin(angle) * speed;
  stone.spin = spin; stone.thrown = true; stone.sweepable = team === 0;
  state.remaining[team]--; state.phase = "sliding"; state.charging = false;
  state.message = team === 0 ? "SWEEP! Hold SHIFT or wiggle the mouse to bend the line" : "GOLD stone sliding — watch the house";
  playThrow();
}
function finishTurn() {
  const totalLeft = state.remaining[0] + state.remaining[1];
  if (totalLeft === 0) return finishEnd();
  state.turnTeam = state.remaining[1 - state.turnTeam] > 0 ? 1 - state.turnTeam : state.turnTeam;
  state.phase = "aim"; placeReadyStone();
  if (state.turnTeam === 1) { state.message = "GOLD is reading the ice…"; state.aiAt = performance.now() + 950; }
  else state.message = state.remaining[0] === 1 && state.hammer === 0 ? "HAMMER STONE — last word is yours" : "Your stone — draw, guard, freeze or take out";
}
function finishEnd() {
  const result = scoreEnd(state.stones);
  state.counting = result.counting; state.phase = "scoring";
  if (result.team >= 0) {
    state.score[result.team] += result.points;
    state.hammer = 1 - result.team;
    state.banner = `${result.team === 0 ? "CORAL" : "GOLD"} +${result.points}`;
    state.bannerSub = `End ${state.end} scored • hammer passes`;
    playScore();
  } else { state.banner = "BLANK END"; state.bannerSub = "No score • hammer stays"; }
  state.bannerUntil = performance.now() + 2600;
  state.message = state.end >= TOTAL_ENDS ? "Match complete — press R for a rematch" : "End scored — next end coming up";
  setTimeout(() => {
    if (state.end >= TOTAL_ENDS) { state.over = true; state.phase = "over"; return; }
    state.end++; resetEnd(true);
  }, shotMode ? 999999 : 2800);
}
function update(dt) {
  state.time += dt;
  if (state.paused || shotMode) return;
  if (state.charging && state.phase === "aim" && state.turnTeam === 0) {
    state.weight += state.chargeDir * dt * 0.55;
    if (state.weight > 1) { state.weight = 1; state.chargeDir = -1; }
    if (state.weight < 0.18) { state.weight = 0.18; state.chargeDir = 1; }
  }
  state.angle = Math.atan2(state.aim.y - HACK.y, state.aim.x - HACK.x);
  const events = [];
  const sweeping = state.sweeping || state.mouse.speed > 900;
  stepPhysics(state.stones, dt, sweeping && state.phase === "sliding", events);
  for (const event of events) if (event.type === "hit") playHit(event.power);
  if (sweeping && state.phase === "sliding" && performance.now() > state.sweepSoundAt) {
    playSweep(); state.sweepSoundAt = performance.now() + 130;
  }
  state.mouse.speed *= Math.pow(0.02, dt);
  if (state.phase === "sliding" && !anyStoneMoving(state.stones)) finishTurn();
  if (state.phase === "aim" && state.turnTeam === 1 && performance.now() >= state.aiAt) {
    const shot = chooseAiShot(state.stones, state.remaining[1], state.hammer);
    state.call = shot.call; state.message = `GOLD calls ${shot.call.toUpperCase()}`;
    throwStone(1, shot.angle, shot.weight, shot.spin);
  }
}
function activeStone() { return state.stones.find((s) => s.live && s.thrown && stoneSpeed(s) > 8); }
function draw() {
  drawArena(ctx, state.time); drawSheet(ctx);
  const path = state.phase === "aim" && state.turnTeam === 0
    ? simulatePath(Math.atan2(state.aim.y - HACK.y, state.aim.x - HACK.x), state.weight, state.spin) : null;
  if (path) drawAim(ctx, state, path);
  for (const stone of state.stones) if (stone.live) drawTrail(ctx, stone);
  const moving = activeStone();
  if (moving) {
    drawPlayer(ctx, moving.x - 66, moving.y - 66, moving.team, "sweep", state.time);
    drawPlayer(ctx, moving.x - 66, moving.y + 66, moving.team, "sweep", state.time + 0.4);
  }
  drawPlayer(ctx, HOUSE.x + 164, HOUSE.y - 168, state.turnTeam, "skip", state.time);
  drawPlayer(ctx, HACK.x - 62, HACK.y + 92, 1 - state.turnTeam, "wait", state.time);
  for (const stone of state.stones) if (stone.live) drawStone(ctx, stone, state.counting.includes(stone));
  drawHud(ctx, state);
  if (state.banner && performance.now() < state.bannerUntil) drawBanner(ctx, state.banner, state.bannerSub);
  if (state.paused) drawBanner(ctx, "PAUSED", "P to resume • H for help • R to restart");
  if (state.over) drawBanner(ctx, state.score[0] >= state.score[1] ? "CORAL WINS" : "GOLD WINS", `${state.score[0]} — ${state.score[1]} • press R for a rematch`);
}
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.033); last = now;
  update(dt); draw(); requestAnimationFrame(frame);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * 1280 / rect.width, y: (event.clientY - rect.top) * 720 / rect.height };
}
canvas.addEventListener("pointermove", (event) => {
  const p = canvasPoint(event);
  state.mouse.speed = Math.abs(p.x - state.mouse.lastX) * 60;
  state.mouse.lastX = p.x; state.mouse.x = p.x; state.mouse.y = p.y;
  if (state.phase === "aim" && state.turnTeam === 0) state.aim = p;
});
canvas.addEventListener("pointerdown", (event) => {
  unlockAudio();
  if (state.phase === "aim" && state.turnTeam === 0) { state.charging = true; state.chargeDir = 1; state.aim = canvasPoint(event); }
  else state.sweeping = true;
});
window.addEventListener("pointerup", () => {
  if (state.charging && state.phase === "aim" && state.turnTeam === 0) {
    throwStone(0, Math.atan2(state.aim.y - HACK.y, state.aim.x - HACK.x), state.weight, state.spin);
  }
  state.sweeping = false;
});
window.addEventListener("keydown", (event) => {
  unlockAudio();
  const key = event.key.toLowerCase();
  if (key === "a") state.spin = -1;
  if (key === "d") state.spin = 1;
  if (key === "w") state.weight = clamp(state.weight + 0.03, 0.18, 1);
  if (key === "s") state.weight = clamp(state.weight - 0.03, 0.18, 1);
  if (key === "shift") state.sweeping = true;
  if (key === "p") state.paused = !state.paused;
  if (key === "h") document.getElementById("help").hidden = false;
  if (key === "r") { state.end = 1; state.hammer = 0; state.over = false; resetEnd(false); }
  if (key === " " && state.phase === "aim" && state.turnTeam === 0 && !state.charging) {
    state.charging = true; state.chargeDir = 1; event.preventDefault();
  }
});
window.addEventListener("keyup", (event) => {
  if (event.key === "Shift") state.sweeping = false;
  if (event.key === " " && state.charging) {
    throwStone(0, Math.atan2(state.aim.y - HACK.y, state.aim.x - HACK.x), state.weight, state.spin);
  }
});
document.querySelectorAll(".call").forEach((button) => button.addEventListener("click", () => { unlockAudio(); setCall(button.dataset.call); }));
const sweepButton = document.getElementById("sweep-btn");
sweepButton.addEventListener("pointerdown", () => { unlockAudio(); state.sweeping = true; });
sweepButton.addEventListener("pointerup", () => { state.sweeping = false; });
document.getElementById("pause-btn").addEventListener("click", () => { state.paused = !state.paused; });
document.getElementById("help-close").addEventListener("click", () => { document.getElementById("help").hidden = true; });

function stagedStone(team, x, y, trailFrom) {
  const stone = makeStone(team, x, y); stone.thrown = true; stone.angle = team ? 0.7 : -0.4;
  if (trailFrom) for (let i = 0; i < 34; i++) {
    const t = i / 33;
    stone.trail.push({ x: trailFrom.x + (x - trailFrom.x) * t, y: trailFrom.y + (y - trailFrom.y) * t + Math.sin(t * 5) * 8, life: 0.25 + t * 0.75 });
  }
  state.stones.push(stone); return stone;
}
function stageShot(n) {
  state.stones = [];
  state.end = 2; state.score = [5, 3]; state.hammer = 0; state.turnTeam = 0;
  state.remaining = [2, 1]; state.phase = "sliding"; state.time = 2.4;
  state.message = "SWEEP! Brush bends the line toward the button";
  stagedStone(1, HOUSE.x - 78, HOUSE.y - 92);
  stagedStone(0, HOUSE.x + 58, HOUSE.y + 44);
  stagedStone(1, HOUSE.x + 112, HOUSE.y - 82);
  stagedStone(0, HOUSE.x - 58, HOUSE.y + 93);
  stagedStone(1, HOUSE.x - 238, HOUSE.y - 28);
  stagedStone(0, HOUSE.x - 318, HOUSE.y + 118);
  if (n === 1) {
    const hero = stagedStone(0, 650, 398, { x: 250, y: 350 });
    hero.vx = 260; hero.vy = -28; hero.spin = 1;
  } else if (n === 2) {
    state.phase = "aim"; state.remaining = [3, 2]; state.call = "draw"; state.weight = 0.58; state.spin = -1;
    state.aim = { x: HOUSE.x - 10, y: HOUSE.y + 30 };
    state.stones.push(makeStone(0, HACK.x, HACK.y));
    state.message = "DRAW called — weight set, curl chosen, release to throw";
  } else if (n === 3) {
    state.end = 3; state.score = [6, 5]; state.remaining = [1, 0];
    const hero = stagedStone(0, HOUSE.x - 96, HOUSE.y - 50, { x: 430, y: 470 });
    hero.vx = 330; hero.vy = -70; hero.flash = 1;
    state.message = "Take-out weight — GOLD guard is about to leave the house";
  } else if (n === 4) {
    state.end = 4; state.score = [8, 5]; state.remaining = [0, 0]; state.phase = "scoring";
    state.counting = state.stones.filter((s) => s.team === 0 && Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) < 150);
    state.banner = "CORAL +2"; state.bannerSub = "End 4 scored • hammer decided it";
    state.bannerUntil = performance.now() + 999999;
    state.message = "Counting stones glow — closest team takes the end";
  }
}
resetEnd(false);
if (shotMode) stageShot(shotMode);
requestAnimationFrame(frame);
