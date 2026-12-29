import { HOUSE, HACK, distance } from "./config.js";

export function bestStone(stones, team) {
  return stones.filter((s) => s.live && s.thrown && s.team === team)
    .sort((a, b) => distance(a, HOUSE) - distance(b, HOUSE))[0] || null;
}
export function scoreEnd(stones) {
  const best = [bestStone(stones, 0), bestStone(stones, 1)];
  if (!best[0] && !best[1]) return { team: -1, points: 0, counting: [] };
  const winner = !best[1] || (best[0] && distance(best[0], HOUSE) < distance(best[1], HOUSE)) ? 0 : 1;
  const limit = best[1 - winner] ? distance(best[1 - winner], HOUSE) : HOUSE.rings[0] + 25;
  const counting = stones.filter((s) => s.live && s.thrown && s.team === winner && distance(s, HOUSE) < limit && distance(s, HOUSE) <= HOUSE.rings[0] + 25);
  return { team: counting.length ? winner : -1, points: counting.length, counting };
}
export function chooseAiShot(stones, throwsLeft, hammerTeam) {
  const mine = bestStone(stones, 1), theirs = bestStone(stones, 0);
  const lastStone = throwsLeft === 1 && hammerTeam === 1;
  let call = "draw", target = { x: HOUSE.x - 8, y: HOUSE.y + 18 }, weight = 0.59;
  if (theirs && distance(theirs, HOUSE) < 92 && (!mine || distance(theirs, HOUSE) < distance(mine, HOUSE))) {
    call = lastStone ? "draw" : "takeout";
    target = lastStone ? { x: HOUSE.x + 34, y: HOUSE.y - 30 } : { x: theirs.x, y: theirs.y };
    weight = lastStone ? 0.60 : 0.88;
  } else if (mine && distance(mine, HOUSE) < 70 && throwsLeft > 2) {
    call = "guard"; target = { x: HOUSE.x - 226, y: HOUSE.y + 28 }; weight = 0.44;
  } else if (theirs && distance(theirs, HOUSE) < 150) {
    call = "freeze"; target = { x: theirs.x - 54, y: theirs.y + 8 }; weight = 0.63;
  }
  const wobble = (Math.random() - 0.5) * 0.018;
  return { call, weight: weight + (Math.random() - 0.5) * 0.035, spin: target.y > HOUSE.y ? -1 : 1,
    angle: Math.atan2(target.y - HACK.y, target.x - HACK.x) + wobble, target };
}
