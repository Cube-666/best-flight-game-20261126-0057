// Render: the whole picture. One job — paint the world the simulation describes.
// Sky, sun, peaks, clouds, patchwork ground, runway, rings, the jet and its shadow.
import { VIEW, PALETTE, FAR } from './config.js';
import { drawPlane } from './plane.js';
import { drawHUD } from './hud.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_DONE = 4;

const SLICES = 32;
const SEGMENTS = 28;
const FIELD_COLORS = [PALETTE.fieldA, PALETTE.fieldB, PALETTE.fieldC, PALETTE.fieldD, PALETTE.forest];

function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function parseColor(c) {
  if (c[0] === '#') {
    const v = parseInt(c.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  const m = c.match(/(\d+)[, ]+(\d+)[, ]+(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
}

function mix(c1, c2, t) {
  const a = parseColor(c1);
  const b = parseColor(c2);
  const r = Math.round(a[0] * (1 - t) + b[0] * t);
  const g = Math.round(a[1] * (1 - t) + b[1] * t);
  const bl = Math.round(a[2] * (1 - t) + b[2] * t);
  return `rgb(${r},${g},${bl})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = VIEW.width;
  const H = VIEW.height;
  const HORIZON = H * 0.46;

  function drawSky(cam, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, HORIZON + 60);
    // Sun, low and warm, fixed in the dawn sky.
    const sunX = W * 0.76;
    const sunY = H * 0.14;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
    glow.addColorStop(0.25, 'rgba(255, 179, 71, 0.55)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
    ctx.fill();
    // Haze hugging the horizon.
    const haze = ctx.createLinearGradient(0, HORIZON - 50, 0, HORIZON + 40);
    haze.addColorStop(0, 'rgba(232, 201, 160, 0)');
    haze.addColorStop(1, 'rgba(232, 201, 160, 0.55)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, HORIZON - 50, W, 90);
  }

  function drawPeaks(world, cam) {
    const peaks = world.state.peaks;
    for (const peak of peaks) {
      const base = world.project(cam, peak.x, 0, peak.z);
      const apex = world.project(cam, peak.x, peak.height, peak.z);
      if (!base || !apex) continue;
      const half = (peak.width / 2) * base.scale;
      if (half < 4) continue;
      const fog = Math.min(0.75, base.dist / FAR);
      // A second ridge behind, lower and paler, so the peak reads as a range.
      const ridgeHalf = half * 1.35;
      const ridgeApexY = apex.y + (base.y - apex.y) * 0.45;
      ctx.fillStyle = mix(PALETTE.rock, PALETTE.haze, Math.min(0.85, fog + 0.15));
      ctx.beginPath();
      ctx.moveTo(base.x - ridgeHalf, base.y);
      ctx.lineTo(apex.x - half * 0.3, ridgeApexY);
      ctx.lineTo(base.x + ridgeHalf * 0.4, base.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = mix(PALETTE.rock, PALETTE.haze, fog);
      ctx.beginPath();
      ctx.moveTo(base.x - half, base.y);
      ctx.lineTo(apex.x, apex.y);
      ctx.lineTo(base.x + half, base.y);
      ctx.closePath();
      ctx.fill();
      // Snow cap: the top quarter of the triangle.
      const capY = apex.y + (base.y - apex.y) * 0.28;
      const capHalf = half * 0.28;
      ctx.fillStyle = mix(PALETTE.snow, PALETTE.haze, fog);
      ctx.beginPath();
      ctx.moveTo(apex.x - capHalf, capY);
      ctx.lineTo(apex.x, apex.y);
      ctx.lineTo(apex.x + capHalf, capY);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawClouds(world, cam) {
    const clouds = [...world.state.clouds].sort((a, b) => b.z - a.z);
    for (const cloud of clouds) {
      const p = world.project(cam, cloud.x, cloud.y, cloud.z);
      if (!p) continue;
      const r = cloud.scale * p.scale;
      if (r < 6 || r > 900) continue;
      ctx.fillStyle = 'rgba(255, 252, 246, 0.82)';
      for (let i = 0; i < cloud.puffs; i += 1) {
        const ox = (hash2(i * 7 + cloud.z, 3) - 0.5) * r * 1.5;
        const oy = (hash2(i * 13 + cloud.z, 9) - 0.5) * r * 0.35;
        const pr = r * (0.42 + hash2(i, cloud.z) * 0.25);
        ctx.beginPath();
        ctx.ellipse(p.x + ox, p.y + oy, pr, pr * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function fieldColor(x, z, dist) {
    const ix = Math.floor(x / 1100);
    const iz = Math.floor(z / 1100);
    const h = hash2(ix, iz);
    let color = FIELD_COLORS[Math.floor(h * FIELD_COLORS.length)];
    // A road: a diagonal band across the patchwork.
    const road = ((x * 0.7 + z * 0.7) % 9000 + 9000) % 9000;
    if (road < 46) color = PALETTE.road;
    // A river: a wavy band that follows the noise.
    const river = Math.abs(Math.sin(x / 2600 + z / 5200) * 2600 - ((z % 5200) - 2600));
    if (river < 34 && h > 0.25) color = PALETTE.river;
    const fog = Math.min(0.8, dist / FAR);
    return mix(color, PALETTE.haze, fog);
  }

  function drawTerrain(world, cam) {
    // The ground first, so no sky ever shows through a gap: a gradient that melts
    // into the haze at the horizon instead of ending in a hard line.
    const groundGrad = ctx.createLinearGradient(0, HORIZON - 2, 0, H);
    groundGrad.addColorStop(0, PALETTE.haze);
    groundGrad.addColorStop(0.25, PALETTE.groundFar);
    groundGrad.addColorStop(1, PALETTE.fieldA);
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, HORIZON - 2, W, H - HORIZON + 2);
    const z0 = cam.z + 90;
    const z1 = cam.z + FAR;
    const zs = [];
    for (let i = 0; i <= SLICES; i += 1) {
      zs.push(z0 * Math.pow(z1 / z0, i / SLICES));
    }
    // Far slices first, near slices last: painter's algorithm.
    for (let i = SLICES - 1; i >= 0; i -= 1) {
      const zNear = zs[i];
      const zFar = zs[i + 1];
      const dNear = zNear - cam.z;
      const dFar = zFar - cam.z;
      const halfNear = dNear * 1.05;
      const halfFar = dFar * 1.05;
      for (let j = 0; j < SEGMENTS; j += 1) {
        const t0 = j / SEGMENTS;
        const t1 = (j + 1) / SEGMENTS;
        const x0n = cam.x - halfNear + t0 * halfNear * 2;
        const x1n = cam.x - halfNear + t1 * halfNear * 2;
        const x0f = cam.x - halfFar + t0 * halfFar * 2;
        const x1f = cam.x - halfFar + t1 * halfFar * 2;
        const p0 = world.project(cam, x0n, world.terrainHeight(x0n, zNear), zNear);
        const p1 = world.project(cam, x1n, world.terrainHeight(x1n, zNear), zNear);
        const p2 = world.project(cam, x1f, world.terrainHeight(x1f, zFar), zFar);
        const p3 = world.project(cam, x0f, world.terrainHeight(x0f, zFar), zFar);
        if (!p0 || !p1 || !p2 || !p3) continue;
        const midX = (x0n + x1n) / 2;
        const midZ = (zNear + zFar) / 2;
        // Slope shading: a quad that climbs reads darker, so the hills have shape.
        // The slope is the rise over the slice's own length, not the raw rise.
        const hNear = (world.terrainHeight(x0n, zNear) + world.terrainHeight(x1n, zNear)) / 2;
        const hFar = (world.terrainHeight(x0f, zFar) + world.terrainHeight(x1f, zFar)) / 2;
        const slope = Math.min(1, (Math.abs(hFar - hNear) / Math.max(1, zFar - zNear)) * 6);
        let fill = fieldColor(midX, midZ, midZ - cam.z);
        if (slope > 0.1) fill = mix(fill, '#24301f', slope * 0.22);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawRunway(world, cam) {
    const runway = world.state.runway;
    if (!runway) return;
    if (runway.z - runway.length / 2 > cam.z + FAR || runway.z + runway.length / 2 < cam.z) return;
    const segs = 14;
    const zA = runway.z - runway.length / 2;
    const zB = runway.z + runway.length / 2;
    for (let i = segs - 1; i >= 0; i -= 1) {
      const za = zA + ((zB - zA) * i) / segs;
      const zb = zA + ((zB - zA) * (i + 1)) / segs;
      const hw = runway.width / 2;
      const p0 = world.project(cam, runway.x - hw, 2, za);
      const p1 = world.project(cam, runway.x + hw, 2, za);
      const p2 = world.project(cam, runway.x + hw, 2, zb);
      const p3 = world.project(cam, runway.x - hw, 2, zb);
      if (!p0 || !p1 || !p2 || !p3) continue;
      const fog = Math.min(0.7, (za - cam.z) / FAR);
      ctx.fillStyle = mix(PALETTE.runway, PALETTE.haze, fog);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fill();
      // Centreline dashes on every other segment.
      if (i % 2 === 0) {
        const c0 = world.project(cam, runway.x - 6, 3, za + (zb - za) * 0.2);
        const c1 = world.project(cam, runway.x + 6, 3, za + (zb - za) * 0.2);
        const c2 = world.project(cam, runway.x + 6, 3, za + (zb - za) * 0.8);
        const c3 = world.project(cam, runway.x - 6, 3, za + (zb - za) * 0.8);
        if (c0 && c1 && c2 && c3) {
          ctx.fillStyle = mix(PALETTE.runwayLine, PALETTE.haze, fog);
          ctx.beginPath();
          ctx.moveTo(c0.x, c0.y);
          ctx.lineTo(c1.x, c1.y);
          ctx.lineTo(c2.x, c2.y);
          ctx.lineTo(c3.x, c3.y);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    // Threshold bars and edge lights at both ends.
    for (const endZ of [zA + 60, zB - 60]) {
      for (let k = -3; k <= 3; k += 1) {
        const b = world.project(cam, runway.x + k * 32, 3, endZ);
        if (!b) continue;
        const w = Math.max(2, 22 * b.scale);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(b.x - w / 2, b.y - w / 6, w, w / 3);
      }
    }
    for (let i = 0; i <= 20; i += 1) {
      const zz = zA + ((zB - zA) * i) / 20;
      for (const side of [-1, 1]) {
        const l = world.project(cam, runway.x + side * (runway.width / 2 + 8), 4, zz);
        if (!l) continue;
        ctx.fillStyle = i % 2 === 0 ? '#ffd76a' : '#7ee2ff';
        ctx.beginPath();
        ctx.arc(l.x, l.y, Math.max(1.5, 5 * l.scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Runway number, big and readable from the air.
    const num = world.project(cam, runway.x, 4, zB - 420);
    if (num) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(10, 90 * num.scale)}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('27', num.x, num.y);
    }
  }

  function drawRings(world, cam, time, showHUD) {
    const rings = [...world.state.rings].sort((a, b) => b.z - a.z);
    for (const ring of rings) {
      if (ring.state === 'done') continue;
      if (ring.z < cam.z - 100 || ring.z > cam.z + FAR) continue;
      const p = world.project(cam, ring.x, ring.y, ring.z);
      if (!p) continue;
      const r = ring.radius * p.scale;
      if (r < 3) continue;
      const isNext = ring.state === 'next';
      const pulse = isNext ? 0.75 + Math.sin(time * 5) * 0.25 : 0.5;
      ctx.save();
      ctx.strokeStyle = isNext ? PALETTE.ringNext : PALETTE.ringFar;
      ctx.globalAlpha = isNext ? 0.95 : 0.6;
      ctx.lineWidth = Math.max(2, r * 0.16);
      if (isNext) {
        ctx.shadowColor = PALETTE.ringNext;
        ctx.shadowBlur = 18 * pulse + 6;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // Inner tick marks so the ring reads as a gate, not a circle.
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = Math.max(1.5, r * 0.05);
      for (let k = 0; k < 4; k += 1) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * r * 0.82, p.y + Math.sin(a) * r * 0.82);
        ctx.lineTo(p.x + Math.cos(a) * r * 0.98, p.y + Math.sin(a) * r * 0.98);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Off-screen arrow to the next ring: the pilot always knows where to go.
    // It is an instrument, so it only shows while the HUD is up.
    const next = world.state.rings[world.state.nextRing];
    if (showHUD && next) {
      const p = world.project(cam, next.x, next.y, next.z);
      if (!p || p.x < 150 || p.x > W - 150 || p.y < 170 || p.y > H - 170) {
        const tx = p ? Math.max(150, Math.min(W - 150, p.x)) : W / 2;
        const ty = p ? Math.max(200, Math.min(H - 200, p.y)) : 220;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.fillStyle = PALETTE.ringNext;
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(13, 8);
        ctx.lineTo(-13, 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 13px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('NEXT RING', 0, 26);
        ctx.restore();
      }
    }
  }

  function drawRain(time) {
    ctx.strokeStyle = 'rgba(200, 220, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 130; i += 1) {
      const x = (i * 97 + time * 900) % (W + 40) - 20;
      const y = (i * 173 + time * 1500) % (H + 40) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 22);
    }
    ctx.stroke();
  }

  function drawScene(world, time, showHUD) {
    const cam = world.camera();
    const s = world.state;
    drawSky(cam, time);
    drawPeaks(world, cam);
    drawClouds(world, cam);
    drawTerrain(world, cam);
    drawRunway(world, cam);
    drawRings(world, cam, time, showHUD);
    // The jet's shadow on the ground below it.
    const ground = world.terrainHeight(s.x, s.z);
    const shadow = world.project(cam, s.x, ground + 4, s.z);
    if (shadow) {
      const alt = Math.max(0, s.y - ground);
      const size = Math.max(6, 2600 / (alt + 220));
      ctx.fillStyle = `rgba(10, 20, 30, ${Math.max(0.08, 0.42 - alt / 2600)})`;
      ctx.beginPath();
      ctx.ellipse(shadow.x, shadow.y, size, size * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // The jet, centre-low, banked with its roll.
    drawPlane(ctx, W / 2, H * 0.60, 1.05, s.roll, s.pitch, s.throttle, s.gearDown, time);
    if (s.mission.rain) drawRain(time);
    // Menus and end screens carry their own text: the HUD stays out of their way.
    if (showHUD) drawHUD(ctx, s, time, world.clearance());
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(6, 12, 22, ${alpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  function bigText(str, x, y, size, color, weight = '800') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function smallText(str, x, y, size, color, weight = '600') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawTitle(world, best, selected) {
    dim(0.45);
    bigText('SKYHAWK', W / 2, 108, 84, '#ffffff');
    smallText('R I N G   R U N N E R', W / 2, 158, 20, PALETTE.ringNext, '700');
    smallText('Three sorties. One jet. Fly the rings, mind the fuel, bring her home.', W / 2, 196, 16, PALETTE.hud);
    const list = world.missionList;
    const cardW = 340;
    const cardH = 148;
    const gap = 24;
    const x0 = W / 2 - ((cardW * 3 + gap * 2) / 2);
    const y0 = 246;
    list.forEach((m, i) => {
      const x = x0 + i * (cardW + gap);
      const chosen = i === selected;
      ctx.fillStyle = chosen ? 'rgba(255, 201, 60, 0.16)' : 'rgba(8, 16, 28, 0.6)';
      ctx.strokeStyle = chosen ? PALETTE.ringNext : 'rgba(234, 246, 255, 0.3)';
      ctx.lineWidth = chosen ? 3 : 1;
      ctx.beginPath();
      ctx.roundRect(x, y0, cardW, cardH, 12);
      ctx.fill();
      ctx.stroke();
      bigText(`${i + 1} · ${m.name}`, x + cardW / 2, y0 + 30, 24, '#ffffff');
      smallText(m.place, x + cardW / 2, y0 + 58, 14, PALETTE.ringNext, '700');
      ctx.fillStyle = PALETTE.hud;
      ctx.font = '500 13px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      const words = m.brief.split(' ');
      let line = '';
      let ly = y0 + 88;
      for (const word of words) {
        if ((line + ' ' + word).trim().length > 42) {
          ctx.fillText(line.trim(), x + cardW / 2, ly);
          line = word;
          ly += 18;
        } else {
          line += ' ' + word;
        }
      }
      if (line.trim()) ctx.fillText(line.trim(), x + cardW / 2, ly);
    });
    smallText('↑ ↓ / W S — pitch   ← → / A D — bank   SHIFT / CTRL — throttle   G — gear   M — sound', W / 2, 452, 15, PALETTE.hud);
    smallText('Mouse steers, wheel sets throttle. On touch: drag left to steer, drag right edge for throttle.', W / 2, 478, 15, PALETTE.hudDim);
    if (best > 0) smallText(`BEST SCORE  ${best}`, W / 2, 522, 16, PALETTE.ringNext, '700');
    const pulse = 0.7 + Math.sin(Date.now() / 350) * 0.3;
    ctx.globalAlpha = pulse;
    bigText('PRESS SPACE OR CLICK TO FLY', W / 2, 580, 26, '#ffffff');
    ctx.globalAlpha = 1;
    smallText('A flight game by Cube-666 · built for the make.fun best flight game bounty', W / 2, H - 28, 12, PALETTE.hudDim, '500');
  }

  function drawPaused() {
    dim(0.55);
    bigText('PAUSED', W / 2, H / 2 - 30, 56, '#ffffff');
    smallText('Press P or Space to keep flying', W / 2, H / 2 + 24, 18, PALETTE.hud);
  }

  function drawOver(world, best) {
    const s = world.state;
    dim(0.55);
    if (s.endReason === 'time') {
      bigText('OUT OF TIME', W / 2, 200, 56, PALETTE.warn);
      smallText('The clock ran out over the canyon.', W / 2, 252, 18, PALETTE.hud);
    } else {
      bigText('CRASHED', W / 2, 200, 56, PALETTE.warn);
      smallText(s.crashReason ? `You flew ${s.crashReason}.` : 'The ground came up fast.', W / 2, 252, 18, PALETTE.hud);
    }
    smallText(`Rings flown  ${s.ringsHit}/${s.rings.length}      Score  ${s.score}      Best  ${Math.max(best, s.score)}`, W / 2, 320, 20, '#ffffff', '700');
    const pulse = 0.7 + Math.sin(Date.now() / 350) * 0.3;
    ctx.globalAlpha = pulse;
    bigText('PRESS SPACE TO FLY AGAIN', W / 2, 400, 26, '#ffffff');
    ctx.globalAlpha = 1;
  }

  function drawDone(world, best) {
    const s = world.state;
    dim(0.5);
    bigText(s.landed ? 'WHEELS DOWN — WELL FLOWN' : 'MISSION COMPLETE', W / 2, 170, 48, PALETTE.ok);
    smallText(`${s.mission.name} · ${s.mission.place}`, W / 2, 222, 18, PALETTE.hud);
    const lines = [
      `Rings flown  ${s.ringsHit}/${s.rings.length}  ·  +${s.ringsHit * 250}`,
      `Sortie bonus  +1000`,
    ];
    if (s.landed) lines.push(`Landing  +${s.landingScore}  (gear down, gentle, on the centreline)`);
    lines.push(`Fuel left  ${Math.round(s.fuel)}%  ·  Time  ${Math.round(s.time)}s`);
    let y = 280;
    for (const line of lines) {
      smallText(line, W / 2, y, 18, '#ffffff');
      y += 30;
    }
    smallText(`SCORE  ${s.score}      BEST  ${Math.max(best, s.score)}`, W / 2, y + 18, 24, PALETTE.ringNext, '800');
    const pulse = 0.7 + Math.sin(Date.now() / 350) * 0.3;
    ctx.globalAlpha = pulse;
    bigText('PRESS SPACE TO FLY AGAIN', W / 2, y + 84, 26, '#ffffff');
    ctx.globalAlpha = 1;
  }

  function draw(world, screen, best, selected, time) {
    ctx.clearRect(0, 0, W, H);
    if (screen === SCREEN_TITLE) {
      // A live valley rolls behind the title: the game is already flying.
      drawScene(world, time, false);
      drawTitle(world, best, selected);
      return;
    }
    drawScene(world, time, screen === SCREEN_PLAY || screen === SCREEN_PAUSED);
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(world, best);
    else if (screen === SCREEN_DONE) drawDone(world, best);
  }

  return { draw };
}
