// The jet, drawn from behind: one job — make the aircraft look built, not drawn.
// Everything is vector paths on the canvas, in one dawn-liveried style.
export function drawPlane(ctx, cx, cy, scale, rollDeg, pitchDeg, throttle, gearDown, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rollDeg * Math.PI) / 180);
  ctx.scale(scale, scale);
  // A little pitch shows as the jet sliding up or down its own frame, not as a tilt.
  ctx.translate(0, -pitchDeg * 0.55);

  const flick = 0.75 + Math.random() * 0.5;
  // Afterburner: a hot teardrop that breathes with the throttle.
  if (throttle > 0.08) {
    const len = 34 + throttle * 46 * flick;
    const grad = ctx.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, 'rgba(255, 236, 160, 0.95)');
    grad.addColorStop(0.35, 'rgba(255, 150, 40, 0.85)');
    grad.addColorStop(1, 'rgba(255, 60, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-13, 22);
    ctx.quadraticCurveTo(0, 22 + len, 13, 22);
    ctx.closePath();
    ctx.fill();
  }

  // Twin tail fins.
  ctx.fillStyle = '#5d6b7d';
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.lineTo(-52, -52);
  ctx.lineTo(-40, -52);
  ctx.lineTo(-22, -12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(34, -6);
  ctx.lineTo(52, -52);
  ctx.lineTo(40, -52);
  ctx.lineTo(22, -12);
  ctx.closePath();
  ctx.fill();
  // Fin tips in squadron orange.
  ctx.fillStyle = '#ff8c2e';
  ctx.beginPath();
  ctx.moveTo(-52, -52);
  ctx.lineTo(-40, -52);
  ctx.lineTo(-43, -40);
  ctx.lineTo(-50, -40);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(52, -52);
  ctx.lineTo(40, -52);
  ctx.lineTo(43, -40);
  ctx.lineTo(50, -40);
  ctx.closePath();
  ctx.fill();

  // Swept wings with a darker leading edge.
  const wingGrad = ctx.createLinearGradient(-150, 0, 150, 0);
  wingGrad.addColorStop(0, '#7e8ea3');
  wingGrad.addColorStop(0.5, '#aeb9c9');
  wingGrad.addColorStop(1, '#7e8ea3');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-18, -8);
  ctx.lineTo(-150, 26);
  ctx.lineTo(-138, 40);
  ctx.lineTo(-14, 26);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, -8);
  ctx.lineTo(150, 26);
  ctx.lineTo(138, 40);
  ctx.lineTo(14, 26);
  ctx.closePath();
  ctx.fill();
  // Wingtip nav lights: red port, green starboard, blinking with time.
  const blink = Math.sin(time * 4) > 0 ? 1 : 0.25;
  ctx.fillStyle = `rgba(255, 70, 60, ${blink})`;
  ctx.beginPath();
  ctx.arc(-146, 32, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(80, 255, 140, ${blink})`;
  ctx.beginPath();
  ctx.arc(146, 32, 4, 0, Math.PI * 2);
  ctx.fill();

  // Fuselage: a tapered body with a centre spine highlight.
  const bodyGrad = ctx.createLinearGradient(-20, 0, 20, 0);
  bodyGrad.addColorStop(0, '#6b7b8f');
  bodyGrad.addColorStop(0.5, '#d7dee8');
  bodyGrad.addColorStop(1, '#5d6b7d');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.quadraticCurveTo(14, -52, 19, -18);
  ctx.quadraticCurveTo(21, 8, 16, 24);
  ctx.lineTo(-16, 24);
  ctx.quadraticCurveTo(-21, 8, -19, -18);
  ctx.quadraticCurveTo(-14, -52, 0, -78);
  ctx.closePath();
  ctx.fill();
  // Spine highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, -76);
  ctx.quadraticCurveTo(5, -50, 6, -18);
  ctx.lineTo(-6, -18);
  ctx.quadraticCurveTo(-5, -50, 0, -76);
  ctx.closePath();
  ctx.fill();

  // Canopy: a glass teardrop catching the dawn.
  const canopyGrad = ctx.createLinearGradient(0, -72, 0, -30);
  canopyGrad.addColorStop(0, '#bfe6ff');
  canopyGrad.addColorStop(0.5, '#3f8fd2');
  canopyGrad.addColorStop(1, '#123a5c');
  ctx.fillStyle = canopyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.quadraticCurveTo(10, -56, 10, -40);
  ctx.quadraticCurveTo(10, -30, 0, -28);
  ctx.quadraticCurveTo(-10, -30, -10, -40);
  ctx.quadraticCurveTo(-10, -56, 0, -72);
  ctx.closePath();
  ctx.fill();

  // Twin exhaust nozzles.
  ctx.fillStyle = '#2c333d';
  ctx.beginPath();
  ctx.ellipse(-11, 24, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(11, 24, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.ellipse(-11, 24, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(11, 24, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Landing gear: three legs when down.
  if (gearDown) {
    ctx.strokeStyle = '#2c333d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(0, 44);
    ctx.moveTo(-14, 22);
    ctx.lineTo(-20, 44);
    ctx.moveTo(14, 22);
    ctx.lineTo(20, 44);
    ctx.stroke();
    ctx.fillStyle = '#1c2128';
    ctx.beginPath();
    ctx.arc(0, 46, 5, 0, Math.PI * 2);
    ctx.arc(-20, 46, 5, 0, Math.PI * 2);
    ctx.arc(20, 46, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wingtip vortices at hard bank: two faint trails.
  if (Math.abs(rollDeg) > 40) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-150, 30);
    ctx.quadraticCurveTo(-190, 60, -220, 110);
    ctx.moveTo(150, 30);
    ctx.quadraticCurveTo(190, 60, 220, 110);
    ctx.stroke();
  }
  ctx.restore();
}
