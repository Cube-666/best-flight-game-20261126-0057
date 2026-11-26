// HUD: the instruments. One job — altitude, speed and heading, lit like a cockpit.
// All drawing is vector; nothing here is an image.
import { VIEW, PALETTE } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 16, 28, 0.55)';
  ctx.strokeStyle = 'rgba(234, 246, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function tape(ctx, x, y, w, h, value, step, unit, format) {
  panel(ctx, x, y, w, h);
  const mid = y + h / 2;
  const pxPerUnit = (h - 40) / (step * 8);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const top = Math.ceil((value - step * 4) / step) * step;
  for (let v = top; v <= value + step * 4; v += step) {
    const yy = mid - (v - value) * pxPerUnit;
    const major = v % (step * 5) === 0;
    ctx.strokeStyle = major ? PALETTE.hud : PALETTE.hudDim;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x + w - 14, yy);
    ctx.lineTo(x + w - (major ? 4 : 8), yy);
    ctx.stroke();
    if (major) text(ctx, format(v), x + 8, yy, 13, PALETTE.hudDim);
  }
  ctx.restore();
  // Current value, boxed.
  ctx.fillStyle = '#0d2436';
  ctx.strokeStyle = PALETTE.hud;
  ctx.beginPath();
  ctx.roundRect(x - 4, mid - 15, w + 8, 30, 5);
  ctx.fill();
  ctx.stroke();
  text(ctx, `${format(value)} ${unit}`, x + w / 2, mid, 16, '#ffffff', 'center', '700');
}

// A compass strip across the top: cardinal points and a heading caret.
function compass(ctx, heading) {
  const w = 460;
  const x0 = VIEW.width / 2 - w / 2;
  const y = 26;
  panel(ctx, x0, y - 16, w, 32);
  const pxPerDeg = w / 120;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y - 16, w, 32);
  ctx.clip();
  const start = Math.floor((heading - 60) / 10) * 10;
  for (let d = start; d <= heading + 60; d += 10) {
    const norm = ((d % 360) + 360) % 360;
    const xx = VIEW.width / 2 + (d - heading) * pxPerDeg;
    const major = norm % 90 === 0;
    const label = norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : norm === 270 ? 'W' : norm % 30 === 0 ? String(norm / 10) : '';
    ctx.strokeStyle = major ? PALETTE.hud : PALETTE.hudDim;
    ctx.beginPath();
    ctx.moveTo(xx, y + 4);
    ctx.lineTo(xx, y + (major ? 12 : 8));
    ctx.stroke();
    if (label) text(ctx, label, xx, y - 6, 12, major ? '#ffffff' : PALETTE.hudDim, 'center');
  }
  ctx.restore();
  // Heading caret and digital readout.
  ctx.fillStyle = PALETTE.ringNext;
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 7, y + 16);
  ctx.lineTo(VIEW.width / 2 + 7, y + 16);
  ctx.lineTo(VIEW.width / 2, y + 26);
  ctx.closePath();
  ctx.fill();
  text(ctx, `${String(Math.round(((heading % 360) + 360) % 360)).padStart(3, '0')}°`, VIEW.width / 2, y + 40, 14, '#ffffff', 'center', '700');
}

// Attitude ball: sky above, ground below, rolling with the jet.
function attitude(ctx, cx, cy, r, pitch, roll) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate((-roll * Math.PI) / 180);
  ctx.translate(0, pitch * 1.6);
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-r, -r * 2, r * 2, r * 2);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-r, 0, r * 2, r * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  for (const d of [-20, -10, 10, 20]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, d * 1.6);
    ctx.lineTo(r * 0.4, d * 1.6);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.hud;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings.
  ctx.fillStyle = PALETTE.ringNext;
  ctx.fillRect(cx - r - 8, cy - 2, 16, 4);
  ctx.fillRect(cx + r - 8, cy - 2, 16, 4);
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
}

export function drawHUD(ctx, s, time, clearance) {
  const W = VIEW.width;
  const H = VIEW.height;
  const heading = ((s.heading % 360) + 360) % 360;

  // Tapes: speed left, altitude right.
  tape(ctx, 18, 96, 92, 240, s.speed, 20, 'kt', (v) => String(Math.round(v)));
  tape(ctx, W - 110, 96, 92, 240, Math.max(0, s.y), 500, 'ft', (v) => String(Math.round(v)));
  text(ctx, 'AIRSPEED', 64, 84, 12, PALETTE.hudDim, 'center');
  text(ctx, 'ALTITUDE', W - 64, 84, 12, PALETTE.hudDim, 'center');
  // Vertical speed under the altimeter.
  const vs = s.speed * 1.6878 * Math.sin((s.pitch * Math.PI) / 180);
  text(ctx, vs >= 0 ? `▲ ${Math.round(vs)} ft/s` : `▼ ${Math.round(-vs)} ft/s`, W - 64, 352, 13, vs >= 0 ? PALETTE.ok : PALETTE.warn, 'center');

  compass(ctx, heading);

  // Mission header: name, rings, score, clock — clear of the compass readout.
  text(ctx, `${s.mission.name.toUpperCase()} — ${s.mission.place.toUpperCase()}`, W / 2, 100, 15, '#ffffff', 'center', '700');
  const ringsText = s.mission.landing && s.missionDone
    ? 'RINGS DONE — LAND ON RUNWAY 27'
    : `RINGS ${s.ringsHit}/${s.rings.length}`;
  text(ctx, ringsText, W / 2, 122, 13, s.missionDone ? PALETTE.ok : PALETTE.ringNext, 'center', '700');
  text(ctx, `SCORE ${s.score}`, W / 2, 144, 13, PALETTE.hud, 'center');
  if (s.mission.timeLimit > 0) {
    const t = Math.max(0, Math.ceil(s.timeLeft));
    const mm = Math.floor(t / 60);
    const ss = String(t % 60).padStart(2, '0');
    text(ctx, `${mm}:${ss}`, W / 2, 166, 15, t < 30 ? PALETTE.warn : '#ffffff', 'center', '700');
  }

  // Attitude ball, bottom centre.
  attitude(ctx, W / 2, H - 78, 52, s.pitch, s.roll);
  text(ctx, 'ATTITUDE', W / 2, H - 14, 11, PALETTE.hudDim, 'center');

  // Throttle bar, bottom left.
  panel(ctx, 18, H - 96, 190, 76);
  text(ctx, 'THROTTLE', 30, H - 82, 11, PALETTE.hudDim);
  const barX = 30;
  const barY = H - 62;
  const barW = 166;
  ctx.fillStyle = 'rgba(234,246,255,0.15)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 14, 7);
  ctx.fill();
  const tGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  tGrad.addColorStop(0, '#2e9e6b');
  tGrad.addColorStop(0.6, '#ffc93c');
  tGrad.addColorStop(1, '#ff5a4e');
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.roundRect(barX, barY, Math.max(4, barW * s.throttle), 14, 7);
  ctx.fill();
  text(ctx, `${Math.round(s.throttle * 100)}%`, barX + barW, barY + 7, 13, '#ffffff', 'right', '700');
  text(ctx, 'SHIFT ▲  CTRL ▼', 30, H - 30, 11, PALETTE.hudDim);

  // Fuel gauge, bottom right.
  panel(ctx, W - 208, H - 96, 190, 76);
  text(ctx, 'FUEL', W - 196, H - 82, 11, PALETTE.hudDim);
  const fW = 166;
  const fX = W - 196;
  const fY = H - 62;
  ctx.fillStyle = 'rgba(234,246,255,0.15)';
  ctx.beginPath();
  ctx.roundRect(fX, fY, fW, 14, 7);
  ctx.fill();
  const fuelColor = s.fuel > 50 ? '#37d67a' : s.fuel > 20 ? '#ffc93c' : '#ff5a4e';
  ctx.fillStyle = fuelColor;
  ctx.beginPath();
  ctx.roundRect(fX, fY, Math.max(4, fW * (s.fuel / 100)), 14, 7);
  ctx.fill();
  text(ctx, `${Math.round(s.fuel)}%`, fX + fW, fY + 7, 13, '#ffffff', 'right', '700');
  const gearText = s.gearDown ? 'GEAR DOWN' : 'GEAR UP';
  text(ctx, `${gearText}  [G]`, W - 30, H - 30, 11, s.gearDown ? PALETTE.ok : PALETTE.hudDim, 'right');

  // Warnings, flashing, centre-top under the header.
  const blink = Math.sin(time * 10) > -0.2;
  let warn = '';
  if (clearance < 150 && !s.landed) warn = '⚠ PULL UP — TERRAIN';
  else if (s.fuel < 20 && s.fuel > 0) warn = '⚠ LOW FUEL';
  else if (s.fuel <= 0) warn = '⚠ FUEL EMPTY — GLIDING';
  else if (s.speed < 90) warn = '⚠ STALL — NOSE DOWN';
  if (warn && blink) {
    ctx.font = '700 20px "Segoe UI", Arial, sans-serif';
    const ww = ctx.measureText(warn).width + 28;
    ctx.fillStyle = 'rgba(120, 10, 10, 0.6)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - ww / 2, 192, ww, 34, 6);
    ctx.fill();
    text(ctx, warn, W / 2, 210, 20, '#ffb3ad', 'center', '700');
  }
}
