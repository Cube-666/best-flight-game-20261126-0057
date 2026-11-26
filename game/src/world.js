// World: terrain, rings, runway, clouds and the flight model. One job — the truth
// about where the plane is, what it hit, and what it scored. The renderer only paints it.
import { FLIGHT, MISSIONS, NEAR, FOCAL, VIEW } from './config.js';
import { createNoise, createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_CRASH = 2;
export const EVENT_LAND = 4;
export const EVENT_OVER = 8;
export const EVENT_MISSION_DONE = 16;

const KNOTS_TO_FPS = 1.6878;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}
function deg2rad(d) {
  return (d * Math.PI) / 180;
}

export function createWorld(missionIndex, seed) {
  const mission = MISSIONS[missionIndex] || MISSIONS[0];
  const rand = createRandom(seed * 31 + mission.seed);
  const noise = createNoise(seed + mission.seed);
  const noise2 = createNoise(seed * 7 + mission.seed + 5);

  // Rolling ground: two octaves of noise over a flat valley floor.
  function baseHeight(x, z) {
    let h = mission.terrainAmp * (noise(x / 2400, z / 2400) * 0.65 + noise2(x / 800, z / 800) * 0.35);
    if (h < 0) h *= 0.4; // valleys stay gentle, hills stay proud
    if (mission.canyon) {
      // A rock canyon: flat floor inside, walls that climb fast outside it.
      const wall = Math.abs(x) - 950;
      if (wall > 0) h += wall * wall * 0.0045;
      else h *= 0.35;
    }
    return h;
  }

  // The airfield is graded flat so a landing is a landing, not a hillside.
  const runway = mission.landing
    ? { x: 0, z: 2500 + (mission.rings + 1) * mission.ringSpacing + 3200, length: 6200, width: 300 }
    : null;
  function terrainHeight(x, z) {
    let h = baseHeight(x, z);
    if (runway) {
      const dz = Math.abs(z - runway.z);
      const dx = Math.abs(x - runway.x);
      if (dz < runway.length / 2 + 900 && dx < runway.width / 2 + 900) {
        const edge = Math.max(dz / (runway.length / 2 + 900), dx / (runway.width / 2 + 900));
        const flat = Math.max(0, 1 - edge * edge);
        h *= 1 - flat;
      }
    }
    return h;
  }

  // Rings: a winding line down the valley, each one above the ground it crosses.
  function buildRings() {
    const rings = [];
    for (let i = 0; i < mission.rings; i += 1) {
      const z = 2500 + (i + 1) * mission.ringSpacing;
      const sway = mission.canyon ? 430 : mission.landing ? 560 : 720;
      const x = Math.sin(i * 0.95 + mission.seed) * sway + Math.sin(i * 0.37) * sway * 0.35;
      const ground = terrainHeight(x, z);
      const y = Math.max(ground + 520, 620 + Math.sin(i * 1.7 + 1) * 260);
      rings.push({ x, y, z, radius: mission.ringRadius, state: 'far' });
    }
    if (rings.length > 0) rings[0].state = 'next';
    return rings;
  }

  function buildClouds() {
    const clouds = [];
    for (let i = 0; i < 26; i += 1) {
      clouds.push({
        x: rand.range(-7000, 7000),
        y: rand.range(1100, 3200),
        z: rand.range(2000, 70000),
        scale: rand.range(420, 1100),
        puffs: Math.floor(rand.range(3, 6)),
      });
    }
    return clouds;
  }

  function buildPeaks() {
    const peaks = [];
    for (let i = 0; i < 9; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      peaks.push({
        x: side * rand.range(8000, 15000),
        z: rand.range(15000, 65000),
        height: rand.range(1800, 3400),
        width: rand.range(3200, 5600),
      });
    }
    return peaks;
  }

  let state;
  let prevZ = 0;
  let prevY = 0;

  function reset() {
    const rings = buildRings();
    state = {
      mission,
      seed,
      x: 0,
      y: 900,
      z: 0,
      heading: 0,
      pitch: 0,
      roll: 0,
      speed: 150,
      throttle: 0.55,
      fuel: mission.fuel,
      gearDown: false,
      rings,
      nextRing: 0,
      ringsHit: 0,
      score: 0,
      time: 0,
      timeLeft: mission.timeLimit,
      crashed: false,
      crashReason: '',
      landed: false,
      landingScore: 0,
      missionDone: false,
      over: false,
      endReason: '',
      windNow: mission.wind,
      clouds: buildClouds(),
      peaks: buildPeaks(),
      runway,
      best: 0,
    };
    prevZ = 0;
    prevY = 900;
  }

  reset();

  // Camera: behind and above the jet, looking where its nose points.
  function camera() {
    const h = deg2rad(state.heading);
    return {
      x: state.x - Math.sin(h) * 95,
      y: state.y + 58,
      z: state.z - Math.cos(h) * 95,
      heading: state.heading,
      pitch: state.pitch * 0.45,
    };
  }

  // Project a world point to the screen. Null when behind the camera.
  function project(cam, px, py, pz) {
    const h = deg2rad(cam.heading);
    const p = deg2rad(cam.pitch);
    const dx = px - cam.x;
    const dy = py - cam.y;
    const dz = pz - cam.z;
    const sinH = Math.sin(h);
    const cosH = Math.cos(h);
    let rx = dx * cosH - dz * sinH;
    let rz = dx * sinH + dz * cosH;
    let ry = dy;
    const sinP = Math.sin(p);
    const cosP = Math.cos(p);
    const ry2 = ry * cosP - rz * sinP;
    const rz2 = ry * sinP + rz * cosP;
    ry = ry2;
    rz = rz2;
    if (rz < NEAR) return null;
    const scale = FOCAL / rz;
    return {
      x: VIEW.width / 2 + rx * scale,
      y: VIEW.height * 0.46 - ry * scale,
      scale,
      dist: rz,
    };
  }

  // One fixed step of flight. `steer` is { pitch, roll, throttle } in -1..1 (throttle 0..1).
  // Returns an event bitmask; the caller reads state for the rest.
  function step(dt, steer, demo) {
    if (state.over) return EVENT_NONE;
    let events = EVENT_NONE;
    state.time += dt;
    if (state.timeLeft > 0) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.over = true;
        state.endReason = 'time';
        return EVENT_OVER;
      }
    }

    // Wind: a steady push plus gusts that breathe with the noise field.
    const gust = mission.gusts * noise(state.time * 0.35, 7.3);
    state.windNow = mission.wind + gust;

    // Throttle slews toward what the pilot asks for; the engine answers in speed.
    const throttleTarget = steer.throttle;
    state.throttle += clamp(throttleTarget - state.throttle, -0.55 * dt, 0.55 * dt);
    const targetSpeed = FLIGHT.minSpeed + state.throttle * (FLIGHT.maxSpeed - FLIGHT.minSpeed);
    state.speed += clamp(targetSpeed - state.speed, -FLIGHT.accel * dt, FLIGHT.accel * dt);
    // Climbing bleeds speed, diving buys it back.
    state.speed -= Math.sin(deg2rad(state.pitch)) * 26 * dt;
    state.speed = clamp(state.speed, 40, 380);

    // The wing answers the stick, smoothly, never instantly.
    const pitchTarget = steer.pitch * FLIGHT.maxPitchUp;
    const rollTarget = steer.roll * FLIGHT.maxRoll;
    state.pitch += clamp(pitchTarget - state.pitch, -FLIGHT.pitchRate * dt, FLIGHT.pitchRate * dt);
    state.roll += clamp(rollTarget - state.roll, -FLIGHT.rollRate * dt, FLIGHT.rollRate * dt);
    if (state.pitch < 0) state.pitch = Math.max(state.pitch, FLIGHT.maxPitchDown);

    // A stalled wing stops flying: the nose drops and the ground comes up fast.
    const stalled = state.speed < FLIGHT.minSpeed;
    if (stalled) state.pitch = Math.max(state.pitch - 26 * dt, -18);

    // Banked turns turn the heading; the nose follows the speed.
    state.heading += state.roll * FLIGHT.turnRate * (state.speed / FLIGHT.cruiseSpeed) * dt;
    const speedFps = state.speed * KNOTS_TO_FPS;
    const vs = speedFps * Math.sin(deg2rad(state.pitch));
    state.y += vs * dt;
    const hRad = deg2rad(state.heading);
    state.x += speedFps * Math.sin(hRad) * Math.cos(deg2rad(state.pitch)) * dt;
    state.z += speedFps * Math.cos(hRad) * Math.cos(deg2rad(state.pitch)) * dt;
    state.x += state.windNow * dt;
    if (state.y > 6000) state.y = 6000;

    // Fuel: the tank is the clock on two of the three sorties.
    if (!demo) {
      state.fuel -= FLIGHT.fuelBurn * (0.25 + state.throttle * 0.75) * dt;
      if (state.fuel <= 0) {
        state.fuel = 0;
        state.throttle = Math.max(state.throttle - 0.3 * dt, 0);
      }
    }

    // Rings: crossing one's plane inside its circle collects it; flying past loses it.
    const ring = state.rings[state.nextRing];
    if (ring) {
      const crossed = prevZ < ring.z && state.z >= ring.z;
      if (crossed) {
        const dx = state.x - ring.x;
        const dy = state.y - ring.y;
        if (Math.sqrt(dx * dx + dy * dy) < ring.radius) {
          ring.state = 'done';
          state.ringsHit += 1;
          state.score += 250;
          state.fuel = Math.min(100, state.fuel + FLIGHT.ringFuel);
          state.nextRing += 1;
          if (state.rings[state.nextRing]) state.rings[state.nextRing].state = 'next';
          events |= EVENT_RING;
        } else {
          ring.state = 'missed';
          state.nextRing += 1;
          if (state.rings[state.nextRing]) state.rings[state.nextRing].state = 'next';
        }
      }
    }
    prevZ = state.z;
    prevY = state.y;

    // The ground, the runway and the canyon walls decide the ending.
    const ground = terrainHeight(state.x, state.z);
    const clearance = state.y - ground;
    if (clearance <= 3) {
      const onRunway =
        runway &&
        Math.abs(state.x - runway.x) < runway.width / 2 &&
        Math.abs(state.z - runway.z) < runway.length / 2;
      const sink = -vs;
      if (onRunway && state.gearDown && state.speed <= FLIGHT.gearSpeedMax && sink <= FLIGHT.sinkSpeedMax) {
        state.landed = true;
        state.over = true;
        state.endReason = 'landed';
        const centre = 1 - Math.abs(state.x - runway.x) / (runway.width / 2);
        const soft = 1 - sink / FLIGHT.sinkSpeedMax;
        const slow = 1 - Math.max(0, state.speed - 120) / (FLIGHT.gearSpeedMax - 120);
        state.landingScore = Math.round(600 + 1400 * Math.max(0, Math.min(1, centre * 0.4 + soft * 0.35 + slow * 0.25)));
        state.score += state.landingScore;
        return EVENT_LAND | EVENT_OVER;
      }
      state.crashed = true;
      state.over = true;
      if (onRunway && !state.gearDown) state.crashReason = 'gear up on the runway';
      else if (onRunway) state.crashReason = 'too fast, too hard — the runway forgives neither';
      else if (mission.canyon && Math.abs(state.x) > 950) state.crashReason = 'into the canyon wall';
      else state.crashReason = stalled ? 'stalled into the ground' : 'into the ground';
      state.endReason = 'crashed';
      return EVENT_CRASH | EVENT_OVER;
    }

    // All rings flown: the sortie is done (or the runway is the last job).
    if (state.nextRing >= state.rings.length && !state.missionDone) {
      state.missionDone = true;
      state.score += 1000;
      events |= EVENT_MISSION_DONE;
      if (!mission.landing) {
        state.over = true;
        state.endReason = 'done';
        return events | EVENT_OVER;
      }
    }
    return events;
  }

  return {
    // A getter, not a snapshot: reset() builds a fresh state object, and every
    // reader of world.state must see the current one, never the first.
    get state() {
      return state;
    },
    missionList: MISSIONS,
    reset,
    step,
    camera,
    project,
    terrainHeight,
    isStalled() {
      return state.speed < FLIGHT.minSpeed;
    },
    clearance() {
      return state.y - terrainHeight(state.x, state.z);
    },
  };
}
