// Rink rendering: festival sheet from above, big hero action, sport HUD.
import {
  CENTRE_Y, ENDS, HACK, HOG_X, HOUSE, SHEET, SHOTS, STONE_R, TEAMS, VIEW, seeded,
} from "./config.js";
import { drawCurler } from "./characters.js";
import { predictPath } from "./physics.js";

const FONT = "Trebuchet MS, Segoe UI, sans-serif";
const pebbles = [];
{
  const rnd = seeded(20261228);
  for (let i = 0; i < 520; i++) {
    pebbles.push({
      x: SHEET.x + rnd() * SHEET.w,
      y: SHEET.y + rnd() * SHEET.h,
      r: 1 + rnd() * 2.2,
      a: 0.05 + rnd() * 0.13,
    });
  }
}
// Spectators sit in two neat stands flanking the scoreboard, in the
// clear gaps beside the title and the ends counter, so no head ever
// touches the lettering. Small heads, regular rows, muted coats.
const stands = [
  { x: 206, w: 146, cols: 8 },
  { x: 924, w: 118, cols: 6 },
];
const crowd = [];
{
  const coats = ["#b8542f", "#c98f1f", "#12879b", "#6d5aa8", "#c9d4dc", "#a83e5f", "#35784a", "#33566f"];
  const skins = ["#f2c49b", "#c98a5e", "#8a5a3b", "#ffd9b3"];
  stands.forEach((stand, side) => {
    for (let row = 0; row < 3; row++) {
      const cols = stand.cols - (row % 2);
      const span = (cols - 1) * 17;
      const startX = stand.x + (stand.w - span) / 2;
      for (let col = 0; col < cols; col++) {
        crowd.push({
          x: startX + col * 17,
          y: 25 + row * 16,
          coat: coats[(col + row * 3 + side * 5) % coats.length],
          skin: skins[(col * 2 + row + side) % skins.length],
          bob: (col + row * 2) * 0.9,
        });
      }
    }
  });
}

function pill(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

function text(ctx, str, x, y, size, colour, align = "center", weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function drawNight(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, "#0a2c52");
  sky.addColorStop(0.55, "#0d3a63");
  sky.addColorStop(1, "#07182e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Snowy festival ground around the sheet.
  ctx.fillStyle = "#dceef7";
  ctx.fillRect(0, SHEET.y - 14, VIEW.w, SHEET.h + 28);
  ctx.fillStyle = "rgba(120,170,210,.35)";
  ctx.fillRect(0, SHEET.y + SHEET.h + 6, VIEW.w, 8);
  // Two little grandstands: board first, then rows of small heads.
  for (const stand of stands) {
    pill(ctx, stand.x, 12, stand.w, 56, 12, "rgba(8,36,62,.9)", "rgba(127,227,242,.35)");
    ctx.strokeStyle = "rgba(127,227,242,.18)";
    ctx.lineWidth = 2;
    for (const benchY of [33, 49]) {
      ctx.beginPath();
      ctx.moveTo(stand.x + 8, benchY);
      ctx.lineTo(stand.x + stand.w - 8, benchY);
      ctx.stroke();
    }
  }
  for (const fan of crowd) {
    const bob = Math.sin(time * 2.2 + fan.bob) * 0.7;
    // Shoulders in a winter coat, head and bobble hat above them.
    ctx.fillStyle = fan.coat;
    ctx.beginPath();
    ctx.roundRect(fan.x - 5.5, fan.y + 3.4 + bob, 11, 6.5, 3.2);
    ctx.fill();
    ctx.fillStyle = fan.skin;
    ctx.beginPath(); ctx.arc(fan.x, fan.y + bob, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fan.coat;
    ctx.beginPath(); ctx.arc(fan.x, fan.y - 1.6 + bob, 4.7, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.beginPath(); ctx.arc(fan.x, fan.y - 6 + bob, 1.5, 0, Math.PI * 2); ctx.fill();
  }
  // String lights sagging over both rails.
  for (const railY of [74, 646]) {
    for (let seg = 0; seg < 4; seg++) {
      const x0 = seg * 320;
      ctx.strokeStyle = "rgba(10,30,50,.75)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x0, railY - 16);
      ctx.quadraticCurveTo(x0 + 160, railY + 16, x0 + 320, railY - 16);
      ctx.stroke();
      for (let i = 1; i < 10; i++) {
        const t = i / 10;
        const x = x0 + 320 * t;
        const y = railY - 16 + Math.sin(t * Math.PI) * 17;
        const glow = 0.72 + 0.28 * Math.sin(time * 3 + i * 1.7 + seg);
        ctx.fillStyle = `rgba(255,205,92,${0.28 * glow})`;
        ctx.beginPath(); ctx.arc(x, y + 7, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = i % 3 === 0 ? "#7fe3f2" : "#ffd35c";
        ctx.beginPath(); ctx.arc(x, y + 7, 4.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // Pines framing the corners.
  for (const [px, py, s] of [[26, 118, 1], [1254, 118, 1], [26, 612, 0.9], [1254, 612, 0.9]]) {
    ctx.fillStyle = "#5a3d22";
    ctx.fillRect(px - 4 * s, py + 26 * s, 8 * s, 16 * s);
    ctx.fillStyle = "#14532d";
    for (let tier = 0; tier < 3; tier++) {
      const w = (34 - tier * 8) * s;
      const top = py - 34 * s + tier * 22 * s;
      ctx.beginPath();
      ctx.moveTo(px - w, top + 34 * s);
      ctx.lineTo(px, top);
      ctx.lineTo(px + w, top + 34 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.beginPath(); ctx.arc(px, py - 36 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSheet(ctx) {
  const ice = ctx.createLinearGradient(SHEET.x, SHEET.y, SHEET.x + SHEET.w, SHEET.y + SHEET.h);
  ice.addColorStop(0, "#eef8fc");
  ice.addColorStop(0.5, "#d9eef8");
  ice.addColorStop(1, "#e8f6fb");
  pill(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 26, ice, "#9fc6da");
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h, 26);
  ctx.clip();
  // Long skating sheen bands.
  ctx.fillStyle = "rgba(255,255,255,.2)";
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.translate(SHEET.x + 140 + i * 250, CENTRE_Y);
    ctx.rotate(-0.32);
    ctx.fillRect(-46, -420, 92, 840);
    ctx.restore();
  }
  for (const p of pebbles) {
    ctx.fillStyle = `rgba(90,140,175,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Lines: centre, hog, tee and back line.
  ctx.strokeStyle = "rgba(38,92,140,.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.x + 16, CENTRE_Y);
  ctx.lineTo(SHEET.x + SHEET.w - 16, CENTRE_Y);
  ctx.stroke();
  ctx.strokeStyle = "#d64545";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(HOG_X, SHEET.y + 14);
  ctx.lineTo(HOG_X, SHEET.y + SHEET.h - 14);
  ctx.stroke();
  ctx.strokeStyle = "rgba(38,92,140,.8)";
  ctx.lineWidth = 4;
  for (const lx of [HOUSE.x, HOUSE.x + HOUSE.r + 14]) {
    ctx.beginPath();
    ctx.moveTo(lx, SHEET.y + 14);
    ctx.lineTo(lx, SHEET.y + SHEET.h - 14);
    ctx.stroke();
  }
  text(ctx, "HOG LINE", HOG_X - 8, SHEET.y + 112, 15, "rgba(180,45,45,.85)", "right");
  // The house: blue, white, red rings and the button.
  const rings = [
    [HOUSE.r, "#2f6fb3"], [HOUSE.r * 0.68, "#f4fafc"],
    [HOUSE.r * 0.38, "#d64545"], [HOUSE.r * 0.15, "#f4fafc"],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(20,60,95,.35)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = "#17365d";
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2); ctx.fill();
  // Hack footholds at the delivery end.
  ctx.fillStyle = "#33566f";
  ctx.beginPath(); ctx.roundRect(HACK.x - 34, HACK.y - 30, 26, 15, 5); ctx.fill();
  ctx.beginPath(); ctx.roundRect(HACK.x - 34, HACK.y + 16, 26, 15, 5); ctx.fill();
  ctx.restore();
  pill(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 26, null, "rgba(23,58,92,.5)");
}

function drawTrail(ctx, state) {
  const trail = state.trail;
  if (trail.length < 2) return;
  // Thick polished brush ribbon: the sweepers' work made visible.
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [width, colour] of [[46, "rgba(127,227,242,.30)"], [32, "rgba(255,255,255,.55)"], [17, "rgba(190,240,250,.8)"]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i++) {
      const prev = trail[i - 1];
      const midX = (prev.x + trail[i].x) / 2;
      const midY = (prev.y + trail[i].y) / 2;
      ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    }
    ctx.stroke();
  }
  // Bristle streaks across the ribbon.
  ctx.strokeStyle = "rgba(70,150,185,.5)";
  ctx.lineWidth = 2.4;
  for (let i = 2; i < trail.length; i += 3) {
    const p = trail[i];
    const q = trail[i - 1];
    const ang = Math.atan2(p.y - q.y, p.x - q.x) + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(p.x - Math.cos(ang) * 19, p.y - Math.sin(ang) * 19);
    ctx.lineTo(p.x + Math.cos(ang) * 19, p.y + Math.sin(ang) * 19);
    ctx.stroke();
  }
}

export function drawStone(ctx, stone, index, time, counting) {
  if (stone.out) return;
  const team = TEAMS[stone.team];
  ctx.fillStyle = "rgba(23,58,92,.32)";
  ctx.beginPath();
  ctx.ellipse(stone.x + 5, stone.y + 9, STONE_R + 3, STONE_R * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  if (stone.hero && stone.moving) {
    const pulse = 1 + Math.sin(time * 7) * 0.08;
    ctx.strokeStyle = "rgba(255,211,92,.95)";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(stone.x, stone.y, (STONE_R + 9) * pulse, 0, Math.PI * 2); ctx.stroke();
    // Speed streaks behind the hero stone.
    const speed = Math.hypot(stone.vx, stone.vy) || 1;
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    ctx.strokeStyle = "rgba(255,255,255,.85)";
    ctx.lineWidth = 4;
    for (const off of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.moveTo(stone.x - ux * 34 - uy * off, stone.y - uy * 34 + ux * off);
      ctx.lineTo(stone.x - ux * (74 + Math.abs(off)), stone.y - uy * (74 + Math.abs(off)) + ux * off);
      ctx.stroke();
    }
  }
  const granite = ctx.createRadialGradient(
    stone.x - 8, stone.y - 10, 4, stone.x, stone.y, STONE_R + 2,
  );
  granite.addColorStop(0, "#aebbc6");
  granite.addColorStop(0.55, "#6e7f8d");
  granite.addColorStop(1, "#46545f");
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(18,38,55,.65)";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  const rnd = seeded(9000 + index * 131);
  ctx.fillStyle = "rgba(255,255,255,.4)";
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 5 + rnd() * 15;
    ctx.beginPath();
    ctx.arc(stone.x + Math.cos(a) * r, stone.y + Math.sin(a) * r, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Handle seen from above: a grip bar bolted across the stone's top,
  // turned by its curl. A bar, never a dot, so it cannot read as an eye.
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = "rgba(18,38,55,.55)";
  ctx.beginPath(); ctx.arc(0, 1.5, 13, 0, Math.PI * 2); ctx.fill();
  // Two mounting posts the bar is bolted to.
  ctx.fillStyle = team.dark;
  for (const px of [-10.5, 10.5]) {
    ctx.beginPath(); ctx.arc(px, 0, 4.6, 0, Math.PI * 2); ctx.fill();
  }
  // The grip itself, with a pale top edge so it lifts off the granite.
  pill(ctx, -16, -4.8, 32, 9.6, 4.8, team.main, team.dark);
  ctx.strokeStyle = team.light;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-11.5, -2.4);
  ctx.lineTo(11.5, -2.4);
  ctx.stroke();
  // Bolt heads at both ends of the bar.
  ctx.fillStyle = team.dark;
  for (const px of [-10.5, 10.5]) {
    ctx.beginPath(); ctx.arc(px, 0.8, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (counting) {
    ctx.strokeStyle = "#ffd35c";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#b96f05";
    ctx.beginPath(); ctx.arc(stone.x + 20, stone.y - 22, 12, 0, Math.PI * 2); ctx.fill();
    text(ctx, "1", stone.x + 20, stone.y - 21, 15, "#fff");
  }
}

function drawAim(ctx, state, time) {
  if (state.phase !== "aim" && state.phase !== "charge" && state.phase !== "ai") return;
  const start = { x: HACK.x + 46, y: CENTRE_Y };
  const weight = state.phase === "charge" ? state.weight : state.suggestedWeight;
  const path = predictPath(state.aimAngle, weight, state.spin, start);
  path.points.forEach((p, i) => {
    const r = 7 - Math.min(3.4, i * 0.22);
    ctx.fillStyle = i % 2 ? "rgba(14,157,181,.92)" : "rgba(255,255,255,.95)";
    ctx.strokeStyle = "rgba(7,107,128,.8)";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  // Predicted resting spot, pulsing so the call reads at a glance.
  const pulse = 1 + Math.sin(time * 5) * 0.14;
  ctx.strokeStyle = "#d64545";
  ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.arc(path.rest.x, path.rest.y, 17 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(path.rest.x - 10, path.rest.y); ctx.lineTo(path.rest.x + 10, path.rest.y);
  ctx.moveTo(path.rest.x, path.rest.y - 10); ctx.lineTo(path.rest.x, path.rest.y + 10);
  ctx.stroke();
}

function drawHammerIcon(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = colour;
  ctx.fillRect(-3, -2, 6, 20);
  ctx.beginPath(); ctx.roundRect(-11, -13, 22, 12, 3); ctx.fill();
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  text(ctx, "ARUS ES", 34, 30, 34, "#ffffff", "left");
  text(ctx, "FESTIVAL CURLING", 36, 58, 15, "#7fe3f2", "left", 800);
  text(ctx, "4 ENDS · 48 STONES", VIEW.w - 34, 30, 19, "#ffffff", "right");
  text(ctx, state.muted ? "SOUND OFF (M)" : "SOUND ON (M)", VIEW.w - 34, 58, 14, "#ffd97a", "right", 800);

  pill(ctx, 372, 10, 536, 62, 18, "rgba(6,32,56,.92)", "rgba(127,227,242,.75)");
  // Team blocks with stones-left dots.
  for (const [teamId, bx] of [["teal", 386], ["gold", 742]]) {
    const team = TEAMS[teamId];
    pill(ctx, bx, 18, 152, 46, 13, team.dark, null);
    text(ctx, team.name, bx + 42, 34, 19, "#fff");
    text(ctx, String(state.score[teamId]), bx + 118, 42, 36, "#fff");
    const thrown = state.stones.filter((s) => s.team === teamId).length;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i < 6 - thrown ? team.light : "rgba(255,255,255,.25)";
      ctx.beginPath(); ctx.arc(bx + 18 + i * 15, 54, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  text(ctx, `END ${state.end}/${ENDS}`, VIEW.w / 2, 30, 24, "#ffffff");
  drawHammerIcon(ctx, VIEW.w / 2 - 58, 54, "#ffd35c");
  text(ctx, `HAMMER ${TEAMS[state.hammer].name}`, VIEW.w / 2 + 14, 55, 16, "#ffd97a");
}

function drawControls(ctx, state) {
  // Shot call buttons, bottom-left, never under the sweepers.
  SHOTS.forEach((shot, i) => {
    const x = 54 + i * 146;
    const active = state.shotId === shot.id && (state.phase === "aim" || state.phase === "charge");
    pill(ctx, x, 654, 134, 50, 14, active ? "#0e9db5" : "rgba(6,32,56,.9)",
      active ? "#ffd35c" : "rgba(127,227,242,.55)");
    text(ctx, shot.label, x + 67, 673, shot.label.length > 6 ? 19 : 22, "#fff");
    text(ctx, `KEY ${shot.key}`, x + 67, 694, 12, active ? "#eafcff" : "#9fd4e8", "center", 800);
  });
  // Curl dial.
  const cx = 700;
  text(ctx, "CURL", cx, 662, 15, "#bfe9f5");
  ctx.strokeStyle = "rgba(191,233,245,.8)";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, 700, 24, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  const needle = Math.PI * 1.5 + state.spin * 0.72;
  ctx.strokeStyle = "#ffd35c";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, 700);
  ctx.lineTo(cx + Math.cos(needle) * 22, 700 + Math.sin(needle) * 22);
  ctx.stroke();
  text(ctx, "A", cx - 38, 692, 16, "#fff");
  text(ctx, "D", cx + 38, 692, 16, "#fff");
  // Weight meter with the called shot's green zone.
  const mx = 800;
  const mw = 426;
  text(ctx, "WEIGHT — HOLD SPACE, RELEASE TO THROW", mx + mw / 2, 662, 16, "#ffffff");
  pill(ctx, mx, 676, mw, 26, 13, "rgba(6,32,56,.92)", "rgba(127,227,242,.6)");
  const zone = state.suggestedWeight;
  ctx.fillStyle = "rgba(63,204,120,.85)";
  ctx.beginPath();
  ctx.roundRect(mx + (zone - 0.055) * mw, 679, 0.11 * mw, 20, 9);
  ctx.fill();
  const shown = state.phase === "charge" || state.phase === "sliding" ? state.weight : 0;
  if (shown > 0) {
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, "#0e9db5");
    grad.addColorStop(0.62, "#ffd35c");
    grad.addColorStop(1, "#d64545");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(mx + 3, 679, Math.max(14, shown * (mw - 6)), 20, 9);
    ctx.fill();
  }
  text(ctx, "DRAW", mx + 34, 689, 13, "#bfe9f5");
  text(ctx, "TAKEOUT", mx + mw - 44, 689, 13, "#ffd97a");
}

function drawCallout(ctx, state, time) {
  if (!state.callout || time > state.callout.until) return;
  const c = state.callout;
  const age = time - (c.born || 0);
  const pop = 1 + Math.max(0, 0.22 - age) * 0.55;
  ctx.save();
  ctx.translate(VIEW.w / 2, 122);
  ctx.scale(pop, pop);
  pill(ctx, -232, -27, 464, 54, 27, "rgba(6,32,56,.94)", c.colour || "#ffd35c");
  text(ctx, c.text, 0, c.sub ? -8 : 1, 29, "#ffffff");
  if (c.sub) text(ctx, c.sub, 0, 15.5, 15, c.colour || "#ffd97a", "center", 800);
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.fillStyle = p.colour;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawOverlay(ctx, state) {
  if (state.help) {
    pill(ctx, 300, 128, 680, 464, 26, "rgba(6,32,56,.96)", "#7fe3f2");
    text(ctx, "HOW TO CURL", VIEW.w / 2, 172, 38, "#fff");
    const lines = [
      "Mouse aims · A / D sets the curl · 1–4 calls the shot",
      "Hold SPACE (or mouse) for weight, release to throw",
      "Hold SHIFT or wiggle the mouse to SWEEP:",
      "sweeping polishes the ice, the stone runs farther",
      "and its line bends harder — watch the brush trail",
      "",
      "DRAW onto the button · GUARD shields the house",
      "FREEZE stops touching theirs · TAKEOUT blasts it out",
      "Closest stone scores; hammer throws last each end.",
      "4 ends, 6 stones a team. P pause · R restart · M mute",
    ];
    lines.forEach((line, i) => text(ctx, line, VIEW.w / 2, 222 + i * 34, 21, "#d9f2fb", "center", 700));
    text(ctx, "Press H to play", VIEW.w / 2, 556, 20, "#ffd35c");
  }
  if (state.paused && !state.help) {
    pill(ctx, 440, 272, 400, 176, 26, "rgba(6,32,56,.95)", "#7fe3f2");
    text(ctx, "PAUSED", VIEW.w / 2, 330, 46, "#fff");
    text(ctx, "P resume · R restart · H help", VIEW.w / 2, 388, 20, "#d9f2fb", "center", 700);
  }
  if (state.phase === "gameover") {
    pill(ctx, 330, 188, 620, 344, 30, "rgba(6,32,56,.96)", "#ffd35c");
    const won = state.score.teal > state.score.gold;
    const tied = state.score.teal === state.score.gold;
    text(ctx, tied ? "A FESTIVAL TIE!" : won ? "TEAL WINS THE FESTIVAL!" : "GOLD TAKES THE FESTIVAL",
      VIEW.w / 2, 258, 40, "#fff");
    text(ctx, `TEAL ${state.score.teal} — ${state.score.gold} GOLD`, VIEW.w / 2, 330, 44, "#ffd97a");
    text(ctx, "Four ends of draws, guards, freezes and takeouts.", VIEW.w / 2, 392, 20, "#d9f2fb", "center", 700);
    text(ctx, "Press R for a rematch", VIEW.w / 2, 452, 24, "#7fe3f2");
  }
}

export function render(ctx, state) {
  const time = state.time;
  drawNight(ctx, time);
  drawSheet(ctx);
  drawTrail(ctx, state);

  const hero = state.hero;
  const sliding = state.phase === "sliding" && hero && !hero.out;
  // Skips call the line from beside the house.
  drawCurler(ctx, 928, 168, 0.88, state.hammer, "skip", time);
  drawCurler(ctx, 928, 552, 0.88, state.hammer === "teal" ? "gold" : "teal", "wait", time + 2);

  // Stones first, then people, so handles stay readable.
  const counting = new Set(state.countingStones || []);
  state.stones.forEach((stone, i) => drawStone(ctx, stone, i, time, counting.has(stone)));
  if (state.phase === "aim" || state.phase === "charge" || state.phase === "ai") {
    drawStone(ctx, { team: state.turnTeam, x: HACK.x + 46, y: CENTRE_Y, angle: 0.4, hero: true, moving: false }, 99, time, false);
  }

  drawAim(ctx, state, time);
  // Thrower sliding out of the hack, big on the left.
  const throwerTeam = sliding ? hero.team : state.turnTeam;
  const throwPose = state.phase === "aim" || state.phase === "charge" || state.phase === "ai" || sliding ? "slide" : "wait";
  drawCurler(ctx, 154, CENTRE_Y - 6, 1.18, throwerTeam, throwPose, time);

  // Two sweepers ride the hero stone, brushes down when sweeping.
  if (sliding) {
    const hx = Math.min(hero.x - 92, 790);
    drawCurler(ctx, hx, hero.y - 66, 1.04, hero.team, state.sweeping ? "sweep" : "wait", time);
    drawCurler(ctx, hx, hero.y + 54, 1.04, hero.team, state.sweeping ? "sweepUp" : "wait", time + 0.45);
  } else if (state.phase === "aim" || state.phase === "charge" || state.phase === "ai") {
    drawCurler(ctx, 452, 252, 1.0, state.turnTeam, "wait", time);
    drawCurler(ctx, 452, 468, 1.0, state.turnTeam, "wait", time + 0.6);
  } else if (state.phase === "scoring" && state.endResult && state.endResult.team) {
    drawCurler(ctx, 540, 288, 1.05, state.endResult.team, "cheer", time);
    drawCurler(ctx, 540, 492, 1.05, state.endResult.team, "cheer", time + 0.5);
  }

  drawParticles(ctx, state);
  drawScoreboard(ctx, state);
  drawControls(ctx, state);
  drawCallout(ctx, state, time);
  if (state.message) {
    pill(ctx, 382, 596, 476, 34, 17, "rgba(6,32,56,.88)", null);
    text(ctx, state.message, 620, 614, 18, "#eafcff", "center", 800);
  }
  drawOverlay(ctx, state);
}
