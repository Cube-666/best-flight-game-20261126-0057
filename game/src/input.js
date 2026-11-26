// Input: keyboard, mouse and touch, one job — turn them into one steering state.
// Steering: pitch -1 (nose down) .. 1 (nose up), roll -1 (left) .. 1 (right),
// throttle 0..1 target, plus edge-triggered actions (confirm, pause, gear, mute, mission).
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GEAR = 4;
export const ACTION_MUTE = 8;
export const ACTION_MISSION_1 = 16;
export const ACTION_MISSION_2 = 32;
export const ACTION_MISSION_3 = 64;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  // Mouse steering: pointer offset from centre, -1..1, while the pointer is down or moved.
  let mouseActive = false;
  let mouseX = 0;
  let mouseY = 0;
  let wheelDelta = 0;
  // Touch steering: drag on the left of the screen steers, drag on the right sets throttle.
  const touches = new Map();
  let touchThrottle = null;

  function keyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyG') {
      actions |= ACTION_GEAR;
    } else if (event.code === 'KeyM') {
      actions |= ACTION_MUTE;
    } else if (event.code === 'Digit1') {
      actions |= ACTION_MISSION_1;
    } else if (event.code === 'Digit2') {
      actions |= ACTION_MISSION_2;
    } else if (event.code === 'Digit3') {
      actions |= ACTION_MISSION_3;
    } else if (event.code.startsWith('Arrow')) {
      event.preventDefault();
    }
  }
  function keyUp(event) {
    keys.delete(event.code);
  }
  function pointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouseY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouseActive = true;
  }
  function pointerDown(event) {
    pointerMove(event);
    actions |= ACTION_CONFIRM;
  }
  function wheel(event) {
    wheelDelta += event.deltaY;
    event.preventDefault();
  }
  function touchStart(event) {
    event.preventDefault();
    for (const t of event.changedTouches) {
      const rect = canvas.getBoundingClientRect();
      const x = (t.clientX - rect.left) / rect.width;
      const y = (t.clientY - rect.top) / rect.height;
      touches.set(t.identifier, { x, y, startX: x, startY: y });
      if (x > 0.72) touchThrottle = y;
    }
    if (touches.size === 1) actions |= ACTION_CONFIRM;
  }
  function touchMove(event) {
    event.preventDefault();
    for (const t of event.changedTouches) {
      const rect = canvas.getBoundingClientRect();
      const x = (t.clientX - rect.left) / rect.width;
      const y = (t.clientY - rect.top) / rect.height;
      const held = touches.get(t.identifier);
      if (held) {
        held.x = x;
        held.y = y;
        if (held.startX > 0.72) touchThrottle = y;
      }
    }
  }
  function touchEnd(event) {
    for (const t of event.changedTouches) {
      const held = touches.get(t.identifier);
      if (held && held.startX > 0.72) touchThrottle = null;
      touches.delete(t.identifier);
    }
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('touchstart', touchStart, { passive: false });
  canvas.addEventListener('touchmove', touchMove, { passive: false });
  canvas.addEventListener('touchend', touchEnd);
  canvas.addEventListener('touchcancel', touchEnd);

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  return {
    // Edge-triggered actions since the last call; reading clears them.
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
    // Continuous steering for this frame. `throttle` is the current value; the
    // returned target is what the pilot is asking for (keys, wheel, touch slider).
    steer(throttle) {
      let pitch = 0;
      let roll = 0;
      let target = throttle;
      if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
      if (keys.has('ShiftLeft') || keys.has('ShiftRight')) target += 0.012;
      if (keys.has('ControlLeft') || keys.has('ControlRight')) target -= 0.012;
      if (mouseActive) {
        // Mouse steers gently: only when the pointer is off-centre, and never
        // past what the keyboard asks for.
        if (Math.abs(mouseX) > 0.12) roll = clamp(roll + mouseX * 0.9, -1, 1);
        if (Math.abs(mouseY) > 0.12) pitch = clamp(pitch - mouseY * 0.9, -1, 1);
      }
      if (wheelDelta !== 0) {
        target -= Math.sign(wheelDelta) * 0.04;
        wheelDelta = 0;
      }
      for (const held of touches.values()) {
        if (held.startX <= 0.72) {
          roll = clamp(roll + (held.x - held.startX) * 2.4, -1, 1);
          pitch = clamp(pitch - (held.y - held.startY) * 2.4, -1, 1);
        }
      }
      if (touchThrottle !== null) target = clamp(1 - touchThrottle, 0.05, 1);
      return { pitch: clamp(pitch, -1, 1), roll: clamp(roll, -1, 1), throttle: clamp(target, 0, 1) };
    },
  };
}
