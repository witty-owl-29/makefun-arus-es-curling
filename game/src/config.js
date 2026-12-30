// ARUS ES — shared rink geometry, teams and shot calls.
export const VIEW = { w: 1280, h: 720 };
export const SHEET = { x: 54, y: 86, w: 1172, h: 548 };
export const CENTRE_Y = 360;
export const HACK = { x: 158, y: CENTRE_Y };
export const HOUSE = { x: 1046, y: CENTRE_Y, r: 148 };
export const HOG_X = 812;
export const STONE_R = 23;
export const ENDS = 4;
export const STONES_PER_TEAM = 6;

export const TEAMS = {
  teal: {
    id: "teal", name: "TEAL", main: "#0e9db5", dark: "#076b80",
    light: "#7fe3f2", jacket: "#0b7f96", pants: "#17365d", skin: "#f2c49b",
  },
  gold: {
    id: "gold", name: "GOLD", main: "#f2a81d", dark: "#b96f05",
    light: "#ffd97a", jacket: "#d98a0b", pants: "#4a2c14", skin: "#c98a5e",
  },
};

export const SHOTS = [
  { id: "draw", label: "DRAW", key: "1", weight: 0.46, blurb: "Curl it onto the button" },
  { id: "guard", label: "GUARD", key: "2", weight: 0.31, blurb: "Park a shield out front" },
  { id: "freeze", label: "FREEZE", key: "3", weight: 0.47, blurb: "Stop touching their stone" },
  { id: "takeout", label: "TAKEOUT", key: "4", weight: 0.78, blurb: "Blast their stone out" },
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const otherTeam = (id) => (id === "teal" ? "gold" : "teal");

// Deterministic pebble / crowd scatter so every render matches.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
