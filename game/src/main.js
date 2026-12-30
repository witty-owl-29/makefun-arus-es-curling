// ARUS ES — game flow: 4 ends, 48 stones, hammer, shot calls, GOLD AI.
import { CENTRE_Y, ENDS, HACK, HOG_X, HOUSE, SHOTS, STONES_PER_TEAM, TEAMS, clamp, dist, otherTeam } from "./config.js";
import { anyMoving, inHouse, launch, makeStone, scoreEnd, stepAll } from "./physics.js";
import { chooseAiShot, shotTarget } from "./ai.js";
import { render } from "./render.js";
import {
  chime, clack, isMuted, releaseWhoosh, startSlide, stopSlide, toggleMute, unlockAudio, updateSlide,
} from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const sceneName = params.get("scene");

const state = {
  time: 0, stones: [], end: 1, score: { teal: 0, gold: 0 }, hammer: "gold",
  throwIndex: 0, turnTeam: "teal", phase: "aim", shotId: "draw",
  aimAngle: -0.04, spin: 0.7, weight: 0, suggestedWeight: 0.46,
  chargeDir: 1, sweeping: false, trail: [], hero: null, heroHit: false,
  callout: null, message: "", particles: [], countingStones: [],
  endResult: null, paused: false, help: false, muted: false, timer: 0,
  aiPlan: null, scene: sceneName,
};

const keys = new Set();
let mouseHeld = false;
let wiggle = 0;
let lastMouseX = null;

function say(text, sub, colour = "#ffd35c", seconds = 3.2) {
  state.callout = { text, sub, colour, born: state.time, until: state.time + seconds };
}

function burst(x, y, colour, count = 16, power = 190) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = power * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      r: 2.5 + Math.random() * 4, life: 0.9, colour,
    });
  }
}

function confetti() {
  const colours = ["#0e9db5", "#ffd35c", "#d64570", "#7fe3f2", "#ffffff"];
  for (let i = 0; i < 90; i++) {
    state.particles.push({
      x: 240 + Math.random() * 800, y: 90 + Math.random() * 60,
      vx: (Math.random() - 0.5) * 90, vy: 70 + Math.random() * 130,
      r: 3 + Math.random() * 4, life: 2.4,
      colour: colours[i % colours.length],
    });
  }
}

function aimAssist() {
  const target = shotTarget(state.shotId, state.stones, state.turnTeam);
  const aimY = target.y - state.spin * 54;
  state.aimAngle = clamp(Math.atan2(aimY - CENTRE_Y, target.x - HACK.x), -0.2, 0.2);
}

function selectShot(shotId) {
  const shot = SHOTS.find((s) => s.id === shotId);
  if (!shot) return;
  state.shotId = shotId;
  state.suggestedWeight = shot.weight;
  if (shotId === "takeout") state.spin *= 0.35;
  if (shotId === "draw" && Math.abs(state.spin) < 0.45) state.spin = 0.7;
  aimAssist();
  state.message = `${shot.label}: ${shot.blurb} — hold SPACE for weight`;
}

function setupThrow() {
  const first = otherTeam(state.hammer);
  state.turnTeam = state.throwIndex % 2 === 0 ? first : state.hammer;
  state.hero = null;
  state.trail = [];
  state.weight = 0;
  state.sweeping = false;
  state.countingStones = [];
  if (state.turnTeam === "gold") {
    state.aiPlan = chooseAiShot(state);
    state.shotId = state.aiPlan.shot;
    state.aimAngle = state.aiPlan.angle;
    state.spin = state.aiPlan.spin;
    state.suggestedWeight = state.aiPlan.weight;
    state.phase = "ai";
    state.timer = 1.25;
    state.message = `GOLD calls ${state.aiPlan.shot.toUpperCase()}…`;
  } else {
    state.phase = "aim";
    selectShot(state.shotId);
    const left = STONES_PER_TEAM - Math.floor(state.throwIndex / 2);
    state.message = `Your stone ${STONES_PER_TEAM - left + 1} of ${STONES_PER_TEAM} — mouse aims, A/D curls`;
  }
}

function throwStone(weight) {
  const stone = makeStone(state.turnTeam, HACK.x + 46, CENTRE_Y);
  stone.hero = true;
  launch(stone, state.aimAngle, weight, state.spin);
  state.stones.push(stone);
  state.hero = stone;
  state.heroHit = false;
  state.weight = weight;
  state.trail = [{ x: stone.x, y: stone.y }];
  state.phase = "sliding";
  state.message = state.turnTeam === "teal"
    ? "SWEEP! Hold SHIFT or wiggle the mouse to bend it"
    : "GOLD stone sliding — watch the curl";
  unlockAudio();
  releaseWhoosh();
  startSlide();
}

function finishThrow() {
  stopSlide();
  state.sweeping = false;
  if (state.hero) state.hero.hero = false;
  if (state.hero && !state.hero.out && !state.heroHit && state.hero.x < HOG_X) {
    state.hero.out = true;
    say("SHORT OF THE HOG LINE", "Stone removed — more weight next time", "#ff9d9d");
  }
  state.throwIndex += 1;
  if (state.throwIndex >= STONES_PER_TEAM * 2) finishEnd();
  else setupThrow();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.endResult = result;
  state.phase = "scoring";
  state.timer = 3.8;
  const live = state.stones.filter(inHouse)
    .sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE));
  state.countingStones = result.team
    ? live.filter((s) => s.team === result.team).slice(0, result.points)
    : [];
  if (result.team) {
    state.score[result.team] += result.points;
    const nextHammer = otherTeam(result.team);
    say(`${TEAMS[result.team].name} SCORES ${result.points}`,
      `Hammer passes to ${TEAMS[nextHammer].name} · End ${state.end} of ${ENDS}`,
      TEAMS[result.team].light, 3.8);
    chime(result.team === "teal");
    if (result.team === "teal") confetti();
    state.pendingHammer = nextHammer;
  } else {
    say("BLANK END", `${TEAMS[state.hammer].name} keeps the hammer`, "#bfe9f5", 3.8);
    state.pendingHammer = state.hammer;
  }
  state.message = `End ${state.end} done — TEAL ${state.score.teal} · ${state.score.gold} GOLD`;
}

function nextEnd() {
  if (state.end >= ENDS) {
    state.phase = "gameover";
    state.message = "Press R for a rematch";
    if (state.score.teal > state.score.gold) confetti();
    return;
  }
  state.end += 1;
  state.hammer = state.pendingHammer || state.hammer;
  state.stones = [];
  state.throwIndex = 0;
  state.endResult = null;
  say(`END ${state.end}`, `${TEAMS[state.hammer].name} has the hammer — last stone`, "#ffd35c", 2.6);
  setupThrow();
}

function restart() {
  state.end = 1;
  state.score = { teal: 0, gold: 0 };
  state.hammer = "gold";
  state.stones = [];
  state.throwIndex = 0;
  state.endResult = null;
  state.paused = false;
  state.help = false;
  say("ARUS ES FESTIVAL", "You throw first — GOLD holds the hammer", "#7fe3f2", 3);
  setupThrow();
}

// ---- staged scenes for screenshots: real renders of this same game ----
function addStone(team, x, y, angle = 0.4) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  state.stones.push(stone);
  return stone;
}

function curvedTrail(x0, y0, cx, cy, x1, y1) {
  state.trail = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    state.trail.push({
      x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1,
      y: (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1,
    });
  }
}

function stageScene(name) {
  state.time = 2.4;
  if (name === "aim") {
    state.end = 2; state.score = { teal: 2, gold: 2 }; state.hammer = "gold";
    state.throwIndex = 6; state.turnTeam = "teal"; state.phase = "aim";
    addStone("gold", 1040, 350, 0.9);
    addStone("teal", 1092, 402, 2.1);
    addStone("gold", 812, 312, 1.4);
    addStone("teal", 762, 424, 2.8);
    state.shotId = "draw"; state.suggestedWeight = 0.46;
    state.spin = 0.75; state.aimAngle = -0.052;
    say("CALL THE DRAW", "Curl around the guard, onto the button", "#7fe3f2", 999);
    state.message = "Mouse aims · A/D curls · hold SPACE for weight";
  } else if (name === "takeout") {
    state.end = 4; state.score = { teal: 5, gold: 5 }; state.hammer = "teal";
    state.throwIndex = 11; state.turnTeam = "teal"; state.phase = "sliding";
    addStone("teal", 1088, 404, 1.9);
    addStone("gold", 1110, 316, 0.6);
    addStone("gold", 688, 500, 2.4);
    const victim = addStone("gold", 1012, 328, 1.1);
    victim.vx = 330; victim.vy = -150; victim.moving = true;
    const hero = addStone("teal", 948, 348, 0.3);
    hero.hero = true; hero.vx = 430; hero.vy = 26; hero.moving = true;
    state.hero = hero;
    curvedTrail(210, 372, 560, 316, 948, 348);
    state.shotId = "takeout"; state.suggestedWeight = 0.78; state.weight = 0.8;
    state.spin = 0.2; state.sweeping = true;
    burst(982, 338, "#ffd35c", 22, 240);
    burst(982, 338, "#ffffff", 14, 170);
    state.particles.forEach((p) => { p.x += p.vx * 0.09; p.y += p.vy * 0.09; p.life = 99; });
    say("TAKEOUT!", "Hammer stone blasts GOLD out of the house", "#ffd35c", 999);
    state.message = "Last stone of the festival — hammer advantage";
  } else if (name === "score") {
    state.end = 3; state.score = { teal: 6, gold: 3 }; state.hammer = "teal";
    state.throwIndex = 12; state.turnTeam = "teal"; state.phase = "scoring";
    const a = addStone("teal", 1030, 342, 0.8);
    const b = addStone("teal", 1076, 388, 2.2);
    addStone("gold", 1130, 298, 1.5);
    addStone("gold", 946, 448, 2.9);
    addStone("teal", 806, 300, 0.2);
    addStone("gold", 856, 452, 1.8);
    state.countingStones = [a, b];
    state.endResult = { team: "teal", points: 2 };
    confetti();
    state.particles.forEach((p) => { p.y += 130 + (p.x % 120); });
    say("TEAL SCORES 2", "Closest stones count · hammer passes to GOLD", "#7fe3f2", 999);
    state.message = "End 3 done — TEAL 6 · 3 GOLD";
  } else {
    // cover: hero draw mid-sweep, brush trail bending toward the house
    state.end = 3; state.score = { teal: 4, gold: 3 }; state.hammer = "teal";
    state.throwIndex = 7; state.turnTeam = "teal"; state.phase = "sliding";
    addStone("teal", 1016, 316, 1.2);
    addStone("gold", 1054, 334, 2.6);
    addStone("teal", 1080, 394, 0.5);
    addStone("gold", 1100, 300, 1.8);
    addStone("gold", 988, 406, 2.2);
    addStone("teal", 806, 296, 0.9);
    const hero = addStone("teal", 652, 340, 0.35);
    hero.hero = true; hero.vx = 395; hero.vy = 34; hero.moving = true;
    state.hero = hero;
    curvedTrail(214, 398, 470, 268, 652, 340);
    state.shotId = "draw"; state.suggestedWeight = 0.46; state.weight = 0.47;
    state.spin = 0.8; state.sweeping = true;
    say("SWEEP! BEND IT IN", "Draw to the button · End 3 · TEAL hammer", "#ffd35c", 999);
    state.message = "Sweeping bends the line — hold SHIFT";
  }
}

function update(dt) {
  state.time += dt;
  if (state.scene) return; // staged screenshot scenes hold their pose
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    p.life -= dt * 0.55;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.scene || state.paused || state.help) return;

  if (state.phase === "aim" && state.turnTeam === "teal") {
    if (keys.has("a")) { state.spin = clamp(state.spin - dt * 1.6, -1, 1); }
    if (keys.has("d")) { state.spin = clamp(state.spin + dt * 1.6, -1, 1); }
  }
  if (state.phase === "charge") {
    state.weight += state.chargeDir * dt * 0.8;
    if (state.weight >= 1) { state.weight = 1; state.chargeDir = -1; }
    if (state.weight <= 0.04) { state.weight = 0.04; state.chargeDir = 1; }
  }
  if (state.phase === "ai") {
    state.timer -= dt;
    if (state.timer <= 0) throwStone(state.aiPlan.weight);
  }
  if (state.phase === "sliding") {
    wiggle = Math.max(0, wiggle - dt * 2600);
    const playerSweep = keys.has("shift") || mouseHeld || wiggle > 420;
    const aiSweep = state.hero && state.hero.team === "gold" &&
      Math.hypot(state.hero.vx, state.hero.vy) < 330 && state.hero.x > 520;
    state.sweeping = Boolean(state.hero && state.hero.moving && (playerSweep || aiSweep));
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      stepAll(state.stones, dt / steps, state.sweeping ? state.hero : null, (strength, x, y) => {
        state.heroHit = true;
        clack(strength);
        burst(x, y, "#ffffff", 10, 150);
        if (strength > 260) say("TAKEOUT!", "Granite on granite", "#ffd35c", 1.6);
      });
    }
    if (state.hero && state.sweeping && !state.hero.out) {
      const last = state.trail[state.trail.length - 1];
      if (!last || dist(state.hero, last) > 16) {
        state.trail.push({ x: state.hero.x, y: state.hero.y });
      }
    }
    if (state.hero) updateSlide(Math.hypot(state.hero.vx, state.hero.vy), state.sweeping);
    if (!anyMoving(state.stones)) finishThrow();
  }
  if (state.phase === "scoring") {
    state.timer -= dt;
    if (state.timer <= 0) nextEnd();
  }
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

canvas.addEventListener("mousemove", (event) => {
  const pos = canvasPos(event);
  if (lastMouseX !== null) wiggle += Math.abs(pos.x - lastMouseX) * 6;
  lastMouseX = pos.x;
  if (state.phase === "aim" && state.turnTeam === "teal" && pos.x > HACK.x + 60) {
    state.aimAngle = clamp(Math.atan2(pos.y - CENTRE_Y, pos.x - HACK.x), -0.2, 0.2);
  }
});

canvas.addEventListener("mousedown", (event) => {
  unlockAudio();
  const pos = canvasPos(event);
  const shotIndex = SHOTS.findIndex((s, i) =>
    pos.x >= 54 + i * 146 && pos.x <= 188 + i * 146 && pos.y >= 654 && pos.y <= 704);
  if (shotIndex >= 0 && state.phase === "aim" && state.turnTeam === "teal") {
    selectShot(SHOTS[shotIndex].id);
    return;
  }
  mouseHeld = true;
  if (state.phase === "aim" && state.turnTeam === "teal" && !state.paused) {
    state.phase = "charge";
    state.weight = 0.04;
    state.chargeDir = 1;
  }
});

window.addEventListener("mouseup", () => {
  if (state.phase === "charge" && mouseHeld) throwStone(state.weight);
  mouseHeld = false;
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  unlockAudio();
  if (key === "shift") keys.add("shift");
  else keys.add(key);
  if (key === "h") state.help = !state.help;
  if (key === "p" || key === "escape") state.paused = !state.paused;
  if (key === "m") state.muted = toggleMute();
  if (key === "r") restart();
  const shot = SHOTS.find((s) => s.key === key);
  if (shot && state.phase === "aim" && state.turnTeam === "teal") selectShot(shot.id);
  if (key === " " && state.phase === "aim" && state.turnTeam === "teal" && !state.paused && !state.help) {
    event.preventDefault();
    state.phase = "charge";
    state.weight = 0.04;
    state.chargeDir = 1;
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key === "shift" ? "shift" : key);
  if (key === " " && state.phase === "charge") throwStone(state.weight);
});

if (sceneName) stageScene(sceneName);
else restart();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
