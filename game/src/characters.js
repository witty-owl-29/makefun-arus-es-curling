// Big alive curlers: covered joints, asymmetric poses, readable faces.
// Drawn in a friendly 3/4 view standing on the top-down sheet.
import { TEAMS } from "./config.js";

function limb(ctx, x1, y1, x2, y2, x3, y3, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(x2, y2, x3, y3);
  ctx.stroke();
}

function shoe(ctx, x, y, flip) {
  ctx.fillStyle = "#f4f7fa";
  ctx.beginPath();
  ctx.ellipse(x + flip * 7, y, 13, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#22384f";
  ctx.fillRect(x + flip * 7 - 12, y + 3, 24, 3);
}

function head(ctx, x, y, team, look, cheer) {
  // Neck + scarf keep the head joined to the jacket, never floating.
  ctx.fillStyle = team.skin;
  ctx.fillRect(x - 6, y + 10, 12, 12);
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(214,120,90,.45)";
  ctx.beginPath(); ctx.arc(x - 10, y + 6, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 11, y + 6, 4.5, 0, Math.PI * 2); ctx.fill();
  // Beanie with team stripe and pompom.
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.arc(x, y - 3, 17.5, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(x, y - 26, x - 17.5, y - 3);
  ctx.fill();
  ctx.fillStyle = team.main;
  ctx.fillRect(x - 17.5, y - 9, 35, 7);
  ctx.fillStyle = team.light;
  ctx.beginPath(); ctx.arc(x + 3, y - 24, 6, 0, Math.PI * 2); ctx.fill();
  // Eyes look toward the stone; brows sell the effort.
  ctx.fillStyle = "#1c2b3a";
  const ex = look * 3;
  ctx.beginPath(); ctx.arc(x - 6 + ex, y + 2, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 6 + ex, y + 2, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#1c2b3a";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 10 + ex, y - 4); ctx.lineTo(x - 2 + ex, y - (cheer ? 6 : 3));
  ctx.moveTo(x + 10 + ex, y - 4); ctx.lineTo(x + 2 + ex, y - (cheer ? 6 : 3));
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (cheer) ctx.arc(x + ex, y + 7, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  else ctx.arc(x + ex, y + 6, 5, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  // Scarf tails flutter behind.
  ctx.strokeStyle = team.light;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 16);
  ctx.quadraticCurveTo(x - 30, y + 22, x - 38, y + 34);
  ctx.stroke();
}

function torso(ctx, x, y, team, lean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  const grad = ctx.createLinearGradient(-24, -34, 24, 30);
  grad.addColorStop(0, team.light);
  grad.addColorStop(0.35, team.jacket);
  grad.addColorStop(1, team.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-22, 28);
  ctx.quadraticCurveTo(-27, -18, -13, -32);
  ctx.quadraticCurveTo(0, -39, 14, -32);
  ctx.quadraticCurveTo(27, -16, 22, 28);
  ctx.quadraticCurveTo(0, 36, -22, 28);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.fillRect(-3, -34, 6, 64);
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(0, -6, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "900 11px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(team.name[0], 0, -5);
  ctx.restore();
}

function brush(ctx, handX, handY, headX, headY, team, scrub) {
  ctx.strokeStyle = "#8a5a33";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(headX, headY - 8);
  ctx.stroke();
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(scrub * 0.18);
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.roundRect(-26, -9, 52, 15, 7);
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  for (let i = -22; i <= 22; i += 6) ctx.fillRect(i, 5, 3.4, 9);
  ctx.restore();
}

// pose: "sweep" | "slide" | "skip" | "cheer" | "wait"
// phase drives scrub / glide / bob so nobody stands stiff.
export function drawCurler(ctx, x, y, scale, teamId, pose, phase) {
  const team = TEAMS[teamId];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const bob = Math.sin(phase * 2.2) * 2;
  // Soft contact shadow anchors the figure to the ice.
  ctx.fillStyle = "rgba(23,58,92,.28)";
  ctx.beginPath();
  ctx.ellipse(2, 64, 40, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  if (pose === "slide") {
    // Delivery lunge: front knee bent, trail leg stretched, arm reaching.
    limb(ctx, -2, 18, -34, 34, -58, 58, 17, team.pants);
    limb(ctx, 4, 18, 26, 30, 30, 58, 18, team.pants);
    shoe(ctx, -58, 60, -1);
    shoe(ctx, 32, 60, 1);
    torso(ctx, 2, -8 + bob * 0.4, team, 0.34);
    limb(ctx, 16, -26, 42, -8, 62, 16, 13, team.jacket);
    limb(ctx, -14, -24, -34, -2, -40, 22, 13, team.jacket);
    ctx.fillStyle = team.skin;
    ctx.beginPath(); ctx.arc(64, 18, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-41, 25, 7.5, 0, Math.PI * 2); ctx.fill();
    head(ctx, 20, -52 + bob * 0.4, team, 1, false);
  } else if (pose === "sweep") {
    const scrub = Math.sin(phase * 13);
    const glide = Math.sin(phase * 3.1);
    limb(ctx, -6, 20, -24 + glide * 6, 42, -30 + glide * 9, 60, 17, team.pants);
    limb(ctx, 8, 20, 24 - glide * 5, 40, 34 - glide * 7, 60, 18, team.pants);
    shoe(ctx, -30 + glide * 9, 62, -1);
    shoe(ctx, 36 - glide * 7, 62, 1);
    torso(ctx, 0, -6 + bob, team, 0.3 + scrub * 0.05);
    const hx = 58 + scrub * 17;
    const hy = 52;
    limb(ctx, 15, -24 + bob, 40, -2, hx - 14, hy - 26, 13, team.jacket);
    limb(ctx, -13, -22 + bob, 12, 2, hx - 30, hy - 34, 13, team.jacket);
    ctx.fillStyle = team.skin;
    ctx.beginPath(); ctx.arc(hx - 13, hy - 25, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hx - 31, hy - 35, 7.5, 0, Math.PI * 2); ctx.fill();
    brush(ctx, hx - 22, hy - 30, hx, hy, team, scrub);
    head(ctx, 16, -50 + bob, team, 1, false);
  } else if (pose === "sweepUp") {
    // Lower sweeper: brush reaches up to the stone's line, body below it.
    const scrub = Math.sin(phase * 13 + 1.4);
    const glide = Math.sin(phase * 3.1 + 0.8);
    limb(ctx, -6, 20, -24 + glide * 6, 42, -30 + glide * 9, 60, 17, team.pants);
    limb(ctx, 8, 20, 24 - glide * 5, 40, 34 - glide * 7, 60, 18, team.pants);
    shoe(ctx, -30 + glide * 9, 62, -1);
    shoe(ctx, 36 - glide * 7, 62, 1);
    torso(ctx, 0, -6 + bob, team, 0.3 + scrub * 0.05);
    const hx = 62 + scrub * 17;
    const hy = -16;
    limb(ctx, 15, -24 + bob, 44, -30, hx - 12, hy - 4, 13, team.jacket);
    limb(ctx, -13, -22 + bob, 16, -34, hx - 30, hy - 12, 13, team.jacket);
    ctx.fillStyle = team.skin;
    ctx.beginPath(); ctx.arc(hx - 11, hy - 4, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hx - 31, hy - 13, 7.5, 0, Math.PI * 2); ctx.fill();
    brush(ctx, hx - 21, hy - 8, hx, hy, team, scrub);
    head(ctx, 16, -50 + bob, team, 1, false);
  } else if (pose === "cheer") {
    const jump = Math.abs(Math.sin(phase * 4.2)) * -10;
    limb(ctx, -7, 20 + jump, -18, 42 + jump, -22, 60, 17, team.pants);
    limb(ctx, 8, 20 + jump, 20, 40 + jump, 27, 60, 18, team.pants);
    shoe(ctx, -22, 62, -1);
    shoe(ctx, 29, 62, 1);
    torso(ctx, 0, -8 + jump, team, Math.sin(phase * 4.2) * 0.07);
    limb(ctx, -16, -26 + jump, -38, -48 + jump, -44, -72 + jump, 13, team.jacket);
    limb(ctx, 16, -26 + jump, 38, -50 + jump, 46, -70 + jump, 13, team.jacket);
    ctx.fillStyle = team.skin;
    ctx.beginPath(); ctx.arc(-45, -75 + jump, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(47, -73 + jump, 8, 0, Math.PI * 2); ctx.fill();
    head(ctx, 0, -54 + jump, team, 0, true);
  } else {
    // skip / wait: weight on one leg, broom planted, free arm pointing.
    const sway = Math.sin(phase * 1.7) * 2.4;
    limb(ctx, -6, 20, -13, 42, -15, 60, 17, team.pants);
    limb(ctx, 8, 20, 19 + sway, 40, 26 + sway, 60, 18, team.pants);
    shoe(ctx, -15, 62, -1);
    shoe(ctx, 28 + sway, 62, 1);
    torso(ctx, sway * 0.4, -8 + bob * 0.5, team, sway * 0.012);
    if (pose === "skip") {
      limb(ctx, 16, -26, 40, -34, 60, -30 + Math.sin(phase * 3) * 4, 13, team.jacket);
      ctx.fillStyle = team.skin;
      ctx.beginPath(); ctx.arc(63, -30 + Math.sin(phase * 3) * 4, 7.5, 0, Math.PI * 2); ctx.fill();
    } else {
      limb(ctx, 16, -24, 30, 0, 26, 24, 13, team.jacket);
      ctx.fillStyle = team.skin;
      ctx.beginPath(); ctx.arc(26, 27, 7.5, 0, Math.PI * 2); ctx.fill();
    }
    limb(ctx, -16, -24, -30, -2, -34, 18, 13, team.jacket);
    ctx.fillStyle = team.skin;
    ctx.beginPath(); ctx.arc(-34, 20, 7.5, 0, Math.PI * 2); ctx.fill();
    brush(ctx, -34, 20, -38, 58, team, 0);
    head(ctx, sway * 0.4, -54 + bob * 0.5, team, pose === "skip" ? 1 : 0, false);
  }
  ctx.restore();
}
