// GOLD skip brain: reads the house, calls a shot, throws with human error.
import { CENTRE_Y, HACK, HOUSE, clamp, dist } from "./config.js";
import { inHouse } from "./physics.js";

function aimAt(target) {
  return Math.atan2(target.y - HACK.y, target.x - HACK.x);
}

export function nearestStone(stones, team, onlyHouse = true) {
  const pool = stones.filter((s) => s.team === team && !s.out && (!onlyHouse || inHouse(s)));
  if (!pool.length) return null;
  return pool.sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE))[0];
}

// Pick draw / guard / freeze / takeout from the live house picture.
export function chooseAiShot(state) {
  const tealBest = nearestStone(state.stones, "teal");
  const goldBest = nearestStone(state.stones, "gold");
  const lastStone = state.throwIndex >= 10;
  const jitter = () => (Math.random() - 0.5) * 0.016;
  const wobble = (w) => clamp(w + (Math.random() - 0.5) * 0.07, 0.08, 1);

  if (tealBest && (!goldBest || dist(tealBest, HOUSE) < dist(goldBest, HOUSE))) {
    if (dist(tealBest, HOUSE) < 62 || lastStone) {
      return { shot: "takeout", angle: aimAt(tealBest) + jitter(), weight: wobble(0.8), spin: 0.25 };
    }
    return { shot: "freeze", angle: aimAt({ x: tealBest.x - 44, y: tealBest.y }) + jitter(), weight: wobble(0.48), spin: -0.5 };
  }
  if (goldBest && state.throwIndex < 6) {
    return { shot: "guard", angle: aimAt({ x: 806, y: CENTRE_Y + (goldBest.y > CENTRE_Y ? 26 : -26) }) + jitter(), weight: wobble(0.32), spin: 0.4 };
  }
  const side = Math.random() < 0.5 ? -1 : 1;
  return {
    shot: "draw",
    angle: aimAt({ x: HOUSE.x - 10, y: CENTRE_Y - side * 46 }) + jitter(),
    weight: wobble(0.46),
    spin: side * 0.75,
  };
}

// Where a called shot wants the stone to finish (aim assist + weight zone).
export function shotTarget(shotId, stones, team) {
  const rival = team === "teal" ? "gold" : "teal";
  const rivalBest = nearestStone(stones, rival);
  if (shotId === "guard") return { x: 806, y: CENTRE_Y };
  if (shotId === "freeze" && rivalBest) return { x: rivalBest.x - 46, y: rivalBest.y };
  if (shotId === "takeout" && rivalBest) return { x: rivalBest.x, y: rivalBest.y };
  return { x: HOUSE.x, y: CENTRE_Y };
}
