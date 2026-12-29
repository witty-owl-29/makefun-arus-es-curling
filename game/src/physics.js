import { SHEET, STONE_RADIUS, clamp } from "./config.js";

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, live: true, thrown: false, trail: [], flash: 0 };
}
export function stoneSpeed(stone) { return Math.hypot(stone.vx, stone.vy); }
export function anyStoneMoving(stones) { return stones.some((s) => s.live && stoneSpeed(s) > 4); }

export function stepPhysics(stones, dt, sweeping, events) {
  for (const stone of stones) {
    if (!stone.live) continue;
    const speed = stoneSpeed(stone);
    if (speed > 0) {
      const ux = stone.vx / speed, uy = stone.vy / speed;
      const curl = stone.spin * (2.2 + speed * 0.011) * (sweeping && stone.sweepable ? 1.55 : 1);
      stone.vx += -uy * curl * dt;
      stone.vy += ux * curl * dt;
      const friction = sweeping && stone.sweepable ? 52 : 92;
      const next = Math.max(0, stoneSpeed(stone) - friction * dt);
      const now = stoneSpeed(stone) || 1;
      stone.vx *= next / now; stone.vy *= next / now;
      if (next < 3) { stone.vx = 0; stone.vy = 0; }
    }
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 2.4;
    stone.flash = Math.max(0, stone.flash - dt * 3);
    if (stone.thrown && stoneSpeed(stone) > 8) {
      stone.trail.push({ x: stone.x, y: stone.y, life: 1 });
      if (stone.trail.length > 90) stone.trail.shift();
    }
    for (const mark of stone.trail) mark.life -= dt * 0.55;
    stone.trail = stone.trail.filter((mark) => mark.life > 0);
    if (stone.y < SHEET.top + 8 || stone.y > SHEET.bottom - 8 || stone.x > SHEET.right + 34) {
      if (stone.thrown && stoneSpeed(stone) > 0) events.push({ type: "out", stone });
      stone.live = false; stone.vx = 0; stone.vy = 0;
    }
    stone.x = clamp(stone.x, SHEET.left - 30, SHEET.right + 60);
  }
  for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) {
    const a = stones[i], b = stones[j];
    if (!a.live || !b.live) continue;
    const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
    const min = STONE_RADIUS * 2;
    if (dist === 0 || dist >= min) continue;
    const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
    a.x -= nx * overlap; a.y -= ny * overlap;
    b.x += nx * overlap; b.y += ny * overlap;
    const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rel < 0) {
      const impulse = -rel * 0.94;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.flash = 1; b.flash = 1;
      events.push({ type: "hit", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.abs(rel) });
    }
  }
}

export function simulatePath(angle, weight, spin) {
  const ghost = makeStone(0, 178, 362);
  ghost.thrown = true; ghost.spin = spin;
  const speed = 225 + weight * 305;
  ghost.vx = Math.cos(angle) * speed; ghost.vy = Math.sin(angle) * speed;
  const points = [];
  const events = [];
  for (let i = 0; i < 260; i++) {
    stepPhysics([ghost], 1 / 60, false, events);
    if (i % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (stoneSpeed(ghost) === 0 || !ghost.live) break;
  }
  return { points, rest: { x: ghost.x, y: ghost.y } };
}
