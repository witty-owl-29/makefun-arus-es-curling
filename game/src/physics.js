// Stone physics: sliding friction, curl, sweeping bend and collisions.
import { HOUSE, SHEET, STONE_R, clamp, dist } from "./config.js";

export const FRICTION = 148;          // px/s^2 on plain ice
export const SWEPT_FRICTION = 94;    // sweeping polishes the path ahead
export const weightToSpeed = (w) => 250 + w * 540;

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 0, angle: 0,
    moving: false, out: false, hero: false, born: 0,
  };
}

export function launch(stone, angle, weight, spin) {
  const speed = weightToSpeed(weight);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
}

// One integration step for a single stone. Sweeping lowers friction and
// visibly bends the line: curl grows as the stone slows, like real ice.
export function stepStone(stone, dt, sweeping) {
  if (!stone.moving || stone.out) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 7) { stone.vx = 0; stone.vy = 0; stone.moving = false; return; }
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const friction = sweeping ? SWEPT_FRICTION : FRICTION;
  const curlBoost = sweeping ? 2.1 : 1;
  const curl = stone.spin * 30 * curlBoost * clamp(320 / speed, 0.45, 1.9);
  stone.vx += (-uy * curl - ux * friction) * dt;
  stone.vy += (ux * curl - uy * friction) * dt;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle += stone.spin * dt * 1.6;
  if (stone.x > SHEET.x + SHEET.w + 6 || stone.x < SHEET.x - 30 ||
      stone.y < SHEET.y + 8 || stone.y > SHEET.y + SHEET.h - 8) {
    stone.out = true;
    stone.moving = false;
  }
}

// Equal-mass elastic collisions: granite clacks and trades momentum.
export function collideStones(stones, onClack) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) / 2 + 0.4;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const va = a.vx * nx + a.vy * ny;
      const vb = b.vx * nx + b.vy * ny;
      if (va - vb <= 0) continue;
      const impulse = (va - vb) * 0.96;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = Math.hypot(a.vx, a.vy) >= 7;
      b.moving = Math.hypot(b.vx, b.vy) >= 7;
      if (onClack) onClack(Math.abs(va - vb), (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }
}

export function stepAll(stones, dt, sweepingStone, onClack) {
  for (const stone of stones) stepStone(stone, dt, stone === sweepingStone);
  collideStones(stones, onClack);
}

export const anyMoving = (stones) => stones.some((s) => s.moving && !s.out);
export const inHouse = (stone) => !stone.out && dist(stone, HOUSE) <= HOUSE.r + STONE_R;

// Curling scoring: only the team closest to the button scores, one point
// for every stone nearer than the other team's best.
export function scoreEnd(stones) {
  const live = stones.filter(inHouse)
    .map((s) => ({ team: s.team, d: dist(s, HOUSE) }))
    .sort((a, b) => a.d - b.d);
  if (!live.length) return { team: null, points: 0, counting: [] };
  const winner = live[0].team;
  const rivalBest = live.find((s) => s.team !== winner);
  const limit = rivalBest ? rivalBest.d : Infinity;
  const counting = live.filter((s) => s.team === winner && s.d < limit);
  return { team: winner, points: counting.length, counting };
}

// Simulate a throw on a copy so the aim line shows the real curl.
export function predictPath(angle, weight, spin, start) {
  const ghost = makeStone("teal", start.x, start.y);
  launch(ghost, angle, weight, spin);
  const points = [];
  for (let t = 0; t < 7 && ghost.moving && !ghost.out; t += 1 / 60) {
    stepStone(ghost, 1 / 60, false);
    if (points.length === 0 || dist(ghost, points[points.length - 1]) > 34) {
      points.push({ x: ghost.x, y: ghost.y });
    }
  }
  return { points, rest: { x: ghost.x, y: ghost.y } };
}
