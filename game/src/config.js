export const VIEW = { width: 1280, height: 720 };
export const SHEET = { left: 74, right: 1206, top: 112, bottom: 612 };
export const HOUSE = { x: 1008, y: 362, rings: [154, 104, 58, 24] };
export const HACK = { x: 178, y: 362 };
export const STONE_RADIUS = 25;
export const STONES_PER_TEAM = 6;
export const TOTAL_ENDS = 4;
export const TEAMS = [
  { id: 0, name: "CORAL", color: "#ff5a4e", dark: "#a9231d", light: "#ffb0a3", skin: "#8a5a3b", hair: "#201612" },
  { id: 1, name: "GOLD", color: "#f4b942", dark: "#9a650d", light: "#ffe2a8", skin: "#c98a5e", hair: "#3a2415" }
];
export const SHOT_CALLS = {
  draw: { label: "DRAW", weight: 0.58, target: { x: HOUSE.x - 18, y: HOUSE.y + 24 } },
  guard: { label: "GUARD", weight: 0.43, target: { x: HOUSE.x - 228, y: HOUSE.y - 34 } },
  takeout: { label: "TAKEOUT", weight: 0.86, target: { x: HOUSE.x, y: HOUSE.y } },
  freeze: { label: "FREEZE", weight: 0.62, target: { x: HOUSE.x - 62, y: HOUSE.y - 42 } }
};
export function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
export function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
