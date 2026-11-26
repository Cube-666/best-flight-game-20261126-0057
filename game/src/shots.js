// Screenshot scenes behind ?shot=title|flight|landing|crash. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (bank toward the next ring, pitch toward its height, throttle steady), so
// the frame is what a short game really looks like and the same seed always gives
// the same frame. The crash scene's pilot flies nose-down on purpose, as a hurried
// player does when the ground comes up.
import { STEP } from './config.js';
import { EVENT_CRASH, EVENT_LAND, EVENT_OVER } from './world.js';
import { SCREEN_DONE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const FLIGHT_SECONDS = 30;
const LANDING_LIMIT_SECONDS = 600;
const CRASH_LIMIT_SECONDS = 120;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Steer toward a point in the sky: bank to its bearing, pitch to its height.
function steerTo(state, tx, ty, tz, throttle) {
  const dx = tx - state.x;
  const dz = Math.max(1, tz - state.z);
  const wantHeading = (Math.atan2(dx, dz) * 180) / Math.PI;
  let diff = wantHeading - state.heading;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return {
    pitch: clamp((ty - state.y) / 320, -1, 1),
    roll: clamp(diff * 0.1, -1, 1),
    throttle,
  };
}

function ringPilot(state) {
  const ring = state.rings[state.nextRing];
  if (!ring) return { pitch: 0, roll: 0, throttle: 0.6 };
  return steerTo(state, ring.x, ring.y, ring.z, 0.68);
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the best
 * score to show and the selected mission. Any unknown name stages the title.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'flight' && name !== 'landing' && name !== 'crash') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
      world.step(STEP, { pitch: 0.08, roll: Math.sin(i * STEP * 0.3) * 0.25, throttle: 0.55 }, true);
    }
    return { screen: SCREEN_TITLE, best: 0, selected: state.mission.id };
  }

  if (name === 'crash') {
    for (let i = 0; i < CRASH_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, { pitch: -0.45, roll: Math.sin(i * STEP * 0.2) * 0.3, throttle: 0.6 }, true);
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: state.score, selected: state.mission.id };
  }

  if (name === 'landing') {
    // Fly every ring, then turn final: gear down, gentle descent onto runway 27.
    for (let i = 0; i < LANDING_LIMIT_SECONDS / STEP; i += 1) {
      let steer;
      if (state.nextRing < state.rings.length) {
        steer = ringPilot(state);
      } else {
        const runway = state.runway;
        const dist = runway.z - state.z;
        state.gearDown = dist < 9000;
        const targetY = 60 + Math.max(0, dist) * 0.045;
        steer = steerTo(state, runway.x, targetY, runway.z, dist < 2500 ? 0.32 : 0.55);
      }
      const events = world.step(STEP, steer, true);
      if (events & (EVENT_CRASH | EVENT_LAND)) break;
      // Hold the approach frame: close enough to read the runway, still flying.
      if (state.runway && state.nextRing >= state.rings.length && state.runway.z - state.z < 5200 && !state.over) {
        break;
      }
    }
    const over = state.over;
    return {
      screen: over ? (state.landed ? SCREEN_DONE : SCREEN_OVER) : SCREEN_PLAY,
      best: state.score,
      selected: state.mission.id,
    };
  }

  // Flight: a good pilot through the first half-minute of the valley.
  for (let i = 0; i < FLIGHT_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, ringPilot(state), true);
    if (events & EVENT_OVER) break;
  }
  return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score, selected: state.mission.id };
}
