import { VIEW, SHEET, HOUSE, HACK, STONE_RADIUS, TEAMS, TOTAL_ENDS, STONES_PER_TEAM } from "./config.js";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
function seeded(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

export function drawArena(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, "#071c33"); sky.addColorStop(0.55, "#0d3550"); sky.addColorStop(1, "#071826");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + seeded(i) * 0.6})`;
    ctx.beginPath(); ctx.arc(seeded(i + 200) * 1280, seeded(i + 400) * 86, 1.4, 0, 7); ctx.fill();
  }
  drawStringLights(ctx, time, 58); drawStringLights(ctx, time, 686);
  for (const x of [28, 1246]) drawPine(ctx, x, 360, x < 100 ? 1 : -1);
  ctx.fillStyle = "#5b3a24"; ctx.fillRect(52, 94, 1176, 536);
  ctx.fillStyle = "#7a4d2c"; ctx.fillRect(60, 102, 1160, 520);
  for (let x = 70; x < 1220; x += 46) { ctx.fillStyle = "rgba(0,0,0,.13)"; ctx.fillRect(x, 102, 3, 520); }
}
function drawCrowd(ctx, y, seed) {
  const colors = ["#ff5a4e", "#f4b942", "#7fe3ff", "#f7f3e8", "#58c98b", "#ff9ecb"];
  for (let row = 0; row < 2; row++) for (let i = 0; i < 62; i++) {
    const x = 42 + i * 19.4 + (row ? 9 : 0), yy = y + row * 18;
    ctx.fillStyle = colors[(i + row * 3) % colors.length];
    ctx.beginPath(); ctx.arc(x, yy + 10, 7, Math.PI, 0); ctx.fill();
    ctx.fillStyle = ["#8a5a3b", "#c98a5e", "#e8b58c"][(i + seed) % 3];
    ctx.beginPath(); ctx.arc(x, yy, 5.2, 0, 7); ctx.fill();
  }
}
function drawStringLights(ctx, time, y) {
  ctx.strokeStyle = "rgba(255,226,168,.55)"; ctx.lineWidth = 2; ctx.beginPath();
  for (let x = 0; x <= 1280; x += 32) ctx.lineTo(x, y + Math.sin(x / 105) * 9);
  ctx.stroke();
  for (let i = 0; i < 34; i++) {
    const x = 18 + i * 37, yy = y + Math.sin(x / 105) * 9 + 5;
    ctx.fillStyle = ["#ffe2a8", "#7fe3ff", "#ff9ecb"][i % 3];
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12 + Math.sin(time * 3 + i) * 4;
    ctx.beginPath(); ctx.arc(x, yy, 4.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
}
function drawPine(ctx, x, y, flip) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1);
  ctx.fillStyle = "#4a2d1b"; ctx.fillRect(-5, 92, 10, 58);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? "#14594a" : "#1b725d";
    ctx.beginPath(); ctx.moveTo(0, -150 + i * 48); ctx.lineTo(42 - i * 3, -58 + i * 48); ctx.lineTo(-42 + i * 3, -58 + i * 48); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.beginPath(); ctx.moveTo(0, -150 + i * 48); ctx.lineTo(18, -112 + i * 48); ctx.lineTo(-18, -112 + i * 48); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawSheet(ctx) {
  const ice = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  ice.addColorStop(0, "#c9f2ff"); ice.addColorStop(0.5, "#eefcff"); ice.addColorStop(1, "#bfe9f7");
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 34);
  ctx.fillStyle = ice; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = "#ffffff"; ctx.stroke();
  ctx.save(); roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 34); ctx.clip();
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = `rgba(90,170,205,${0.05 + seeded(i + 900) * 0.1})`;
    ctx.beginPath(); ctx.ellipse(SHEET.left + seeded(i) * 1130, SHEET.top + seeded(i + 300) * 500, 18 + seeded(i + 600) * 44, 3, seeded(i) * 0.5, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = "rgba(40,110,150,.28)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.left + 18, HOUSE.y); ctx.lineTo(SHEET.right - 18, HOUSE.y); ctx.stroke();
  for (const x of [HACK.x, HOUSE.x - HOUSE.rings[0], HOUSE.x, HOUSE.x + HOUSE.rings[0]]) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.top + 16); ctx.lineTo(x, SHEET.bottom - 16); ctx.stroke();
  }
  const ringColors = ["#2778c8", "#ffffff", "#e8433a", "#ffffff"];
  HOUSE.rings.forEach((r, i) => {
    ctx.fillStyle = ringColors[i]; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(20,70,110,.35)"; ctx.lineWidth = 3; ctx.stroke();
  });
  ctx.fillStyle = "#173f5f"; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 7, 0, 7); ctx.fill();
  ctx.fillStyle = "#173f5f"; ctx.font = "900 19px Verdana"; ctx.textAlign = "center";
  ctx.fillText("HOUSE", HOUSE.x, SHEET.top + 34);
  ctx.fillText("HACK", HACK.x, SHEET.top + 34);
  ctx.fillStyle = "#173f5f"; roundRect(ctx, HACK.x - 34, HACK.y - 8, 68, 16, 8); ctx.fill();
  ctx.save(); ctx.translate(492, 362); ctx.rotate(-0.04);
  ctx.fillStyle = "rgba(23,97,127,.16)"; ctx.font = "900 54px Verdana"; ctx.textAlign = "center";
  ctx.fillText("ARUS ES", 0, -88);
  ctx.font = "900 19px Verdana"; ctx.fillStyle = "rgba(23,97,127,.34)";
  ctx.fillText("DRAW  •  GUARD  •  FREEZE  •  TAKEOUT", 0, 132);
  ctx.restore();
  for (const [x, label] of [[360, "HOG"], [560, "SWEEP ZONE"], [760, "GUARD LINE"]]) {
    ctx.fillStyle = "rgba(23,63,95,.55)"; ctx.font = "900 15px Verdana"; ctx.textAlign = "center";
    ctx.fillText(label, x, SHEET.bottom - 24);
    ctx.strokeStyle = "rgba(39,120,200,.35)"; ctx.beginPath(); ctx.moveTo(x, SHEET.top + 44); ctx.lineTo(x, SHEET.bottom - 44); ctx.stroke();
  }
  ctx.restore();
}

export function drawTrail(ctx, stone) {
  if (stone.trail.length < 2) return;
  ctx.lineCap = "round";
  for (let i = 1; i < stone.trail.length; i++) {
    const a = stone.trail[i - 1], b = stone.trail[i];
    ctx.strokeStyle = `rgba(255,255,255,${b.life * 0.95})`;
    ctx.lineWidth = 26 * b.life;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = `rgba(35,150,205,${b.life * 0.55})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y - 10); ctx.lineTo(b.x, b.y - 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(a.x, a.y + 10); ctx.lineTo(b.x, b.y + 10); ctx.stroke();
  }
}
export function drawStone(ctx, stone, counting) {
  const team = TEAMS[stone.team];
  ctx.fillStyle = "rgba(20,60,90,.28)";
  ctx.beginPath(); ctx.ellipse(stone.x + 5, stone.y + 9, STONE_RADIUS, STONE_RADIUS * 0.72, 0, 0, 7); ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 9, stone.y - 11, 4, stone.x, stone.y, STONE_RADIUS + 4);
  body.addColorStop(0, "#ffffff"); body.addColorStop(0.45, "#d7e5ec"); body.addColorStop(1, "#7f97a6");
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_RADIUS, 0, 7); ctx.fill();
  ctx.lineWidth = counting ? 6 : 3; ctx.strokeStyle = counting ? "#ffe45e" : "#49687c"; ctx.stroke();
  ctx.fillStyle = team.color; ctx.beginPath(); ctx.arc(stone.x, stone.y, 16, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(stone.x, stone.y); ctx.rotate(stone.angle);
  ctx.fillStyle = team.dark; roundRect(ctx, -13, -5, 26, 10, 5); ctx.fill();
  ctx.fillStyle = team.light; roundRect(ctx, -10, -3, 20, 4, 2); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
  ctx.restore();
  if (stone.flash > 0) {
    ctx.strokeStyle = `rgba(255,228,94,${stone.flash})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_RADIUS + 10 + (1 - stone.flash) * 18, 0, 7); ctx.stroke();
  }
}

export function drawPlayer(ctx, x, y, teamId, pose, time) {
  const team = TEAMS[teamId], bob = Math.sin(time * 9 + x) * (pose === "sweep" ? 3 : 1);
  ctx.save(); ctx.translate(x, y + bob);
  ctx.fillStyle = "rgba(20,60,90,.25)"; ctx.beginPath(); ctx.ellipse(4, 30, 27, 10, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#20303d"; ctx.lineWidth = 11; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-6, 16); ctx.lineTo(-17, 38); ctx.moveTo(8, 16); ctx.lineTo(20, 36); ctx.stroke();
  ctx.fillStyle = team.color; roundRect(ctx, -19, -18, 38, 42, 16); ctx.fill();
  ctx.fillStyle = team.light; roundRect(ctx, -19, 4, 38, 8, 4); ctx.fill();
  ctx.fillStyle = team.skin; ctx.beginPath(); ctx.arc(0, -31, 16, 0, 7); ctx.fill();
  ctx.fillStyle = team.hair; ctx.beginPath(); ctx.arc(0, -38, 16, Math.PI, 0); ctx.fill();
  ctx.fillStyle = team.dark; roundRect(ctx, -17, -48, 34, 10, 5); ctx.fill();
  ctx.fillStyle = "#17242e"; ctx.beginPath(); ctx.arc(-5, -31, 2.2, 0, 7); ctx.arc(6, -31, 2.2, 0, 7); ctx.fill();
  ctx.strokeStyle = "#17242e"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(1, -25, 6, 0.15, Math.PI - 0.4); ctx.stroke();
  if (pose === "sweep") {
    const swing = Math.sin(time * 16) * 18;
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(48 + swing, 34); ctx.stroke();
    ctx.fillStyle = team.color; roundRect(ctx, 34 + swing, 30, 34, 13, 5); ctx.fill();
    ctx.strokeStyle = team.skin; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(14, -8); ctx.lineTo(34 + swing * 0.5, 14); ctx.stroke();
  } else if (pose === "skip") {
    ctx.strokeStyle = team.skin; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(15, -8); ctx.lineTo(42, -28); ctx.stroke();
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-30, 42); ctx.stroke();
  } else {
    ctx.strokeStyle = team.skin; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(15, -6); ctx.lineTo(34, 12); ctx.stroke();
  }
  ctx.restore();
}

export function drawHud(ctx, state) {
  ctx.fillStyle = "rgba(5,28,46,.92)"; roundRect(ctx, 54, 14, 1172, 72, 20); ctx.fill();
  ctx.strokeStyle = "#7fe3ff"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "left"; ctx.fillStyle = "#ffe2a8"; ctx.font = "900 31px Verdana";
  ctx.fillText("ARUS ES", 78, 48);
  ctx.font = "700 14px Verdana"; ctx.fillStyle = "#bfe9f7"; ctx.fillText("FESTIVAL CURLING", 80, 72);
  drawTeamScore(ctx, 330, 0, state); drawTeamScore(ctx, 800, 1, state);
  ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; ctx.font = "900 25px Verdana";
  ctx.fillText(`END ${state.end} / ${TOTAL_ENDS}`, 640, 45);
  ctx.font = "800 15px Verdana"; ctx.fillStyle = "#ffe2a8";
  ctx.fillText(`HAMMER: ${TEAMS[state.hammer].name}  •  LAST STONE`, 640, 71);
  ctx.fillStyle = "rgba(5,28,46,.88)"; roundRect(ctx, 54, 628, 1172, 42, 16); ctx.fill();
  ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; ctx.font = "800 19px Verdana";
  ctx.fillText(state.message, 640, 656);
}
function drawTeamScore(ctx, x, teamId, state) {
  const team = TEAMS[teamId];
  ctx.fillStyle = team.color; ctx.beginPath(); ctx.arc(x, 50, 22, 0, 7); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, 50, 9, 0, 7); ctx.fill();
  ctx.textAlign = "left"; ctx.fillStyle = "#ffffff"; ctx.font = "900 24px Verdana";
  ctx.fillText(`${team.name}  ${state.score[teamId]}`, x + 32, 48);
  for (let i = 0; i < STONES_PER_TEAM; i++) {
    ctx.fillStyle = i < state.remaining[teamId] ? team.color : "rgba(255,255,255,.22)";
    ctx.beginPath(); ctx.arc(x + 38 + i * 20, 69, 7, 0, 7); ctx.fill();
  }
  if (state.hammer === teamId) { ctx.fillStyle = "#ffe45e"; ctx.font = "900 20px Verdana"; ctx.fillText("⚒", x + 176, 48); }
}
export function drawAim(ctx, state, path) {
  if (!path) return;
  ctx.fillStyle = "rgba(255,255,255,.92)";
  path.points.forEach((p, i) => { ctx.beginPath(); ctx.arc(p.x, p.y, i % 3 === 0 ? 6 : 4, 0, 7); ctx.fill(); });
  ctx.strokeStyle = "#ff5a4e"; ctx.lineWidth = 4; ctx.setLineDash([8, 7]);
  ctx.beginPath(); ctx.arc(path.rest.x, path.rest.y, 31, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  const x = 168, y = 520, w = 250;
  ctx.fillStyle = "rgba(5,28,46,.9)"; roundRect(ctx, x - 14, y - 42, w + 28, 82, 16); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = "900 16px Verdana"; ctx.textAlign = "left";
  ctx.fillText(`WEIGHT  ${state.call.toUpperCase()}`, x, y - 16);
  ctx.fillStyle = "#31566e"; roundRect(ctx, x, y, w, 18, 9); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#58c98b"); grad.addColorStop(0.65, "#f4b942"); grad.addColorStop(1, "#ff5a4e");
  ctx.fillStyle = grad; roundRect(ctx, x, y, w * state.weight, 18, 9); ctx.fill();
  ctx.fillStyle = "#ffe2a8"; ctx.font = "800 14px Verdana";
  ctx.fillText(state.spin < 0 ? "CURL ◀  A/D" : "CURL ▶  A/D", x, y + 36);
}
export function drawBanner(ctx, title, sub) {
  ctx.fillStyle = "rgba(5,28,46,.88)"; roundRect(ctx, 390, 258, 500, 132, 26); ctx.fill();
  ctx.strokeStyle = "#ffe2a8"; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = "center"; ctx.fillStyle = "#ffe45e"; ctx.font = "900 44px Verdana";
  ctx.fillText(title, 640, 318);
  ctx.fillStyle = "#ffffff"; ctx.font = "800 20px Verdana"; ctx.fillText(sub, 640, 354);
}
