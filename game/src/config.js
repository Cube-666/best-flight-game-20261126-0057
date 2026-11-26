// Skyhawk — Ring Runner: tuning, palette and missions.
// One job: every number the game is built from, in one place. Nothing here draws or steps.
export const STEP = 1 / 60;
export const VIEW = { width: 1280, height: 800 };
export const FOCAL = 720; // perspective focal length, in pixels at 1280 wide
export const NEAR = 60; // closest projected distance, feet
export const FAR = 20000; // terrain draw distance, feet

// Flight model (speeds in knots, altitudes in feet, angles in degrees).
export const FLIGHT = {
  minSpeed: 90, // below this the wing stops flying and the nose drops
  maxSpeed: 340, // flat out, full throttle, level
  cruiseSpeed: 210, // where the throttle sits most of the time
  accel: 26, // knots per second toward the throttle's target speed
  climbBleed: 0.55, // knots lost per second per degree of climb
  diveGain: 0.5, // knots gained per second per degree of dive
  pitchRate: 34, // degrees per second of elevator authority
  rollRate: 95, // degrees per second of aileron authority
  maxPitchUp: 28,
  maxPitchDown: -24,
  maxRoll: 72,
  turnRate: 0.42, // heading degrees per second per degree of bank, at speed
  fuelBurn: 0.22, // percent of tank per second at full throttle
  ringFuel: 4, // percent of tank a ring gives back
  gearSpeedMax: 185, // fastest touchdown that still counts as a landing
  sinkSpeedMax: 9, // fastest descent (ft/s) that still counts as a landing
};

export const BEST_KEY = 'skyhawk-ring-runner-best';

// A dawn palette, one style for sky, ground and instruments.
export const PALETTE = {
  skyTop: '#1c3a6e',
  skyMid: '#5f8fce',
  skyLow: '#f2b06a',
  sunCore: '#fff3c4',
  sunGlow: '#ffb347',
  haze: '#e8c9a0',
  groundFar: '#7d9b6a',
  fieldA: '#5d8a4a',
  fieldB: '#8aa653',
  fieldC: '#b59a5a',
  fieldD: '#6f7f4e',
  forest: '#3e6b34',
  road: '#4a4640',
  river: '#3f7fb5',
  rock: '#8d8578',
  snow: '#f4f7fb',
  runway: '#33373d',
  runwayLine: '#f2f2e8',
  ringNext: '#ffc93c',
  ringDone: '#37d67a',
  ringFar: '#57c8e8',
  hud: '#eaf6ff',
  hudDim: '#9fc3dd',
  warn: '#ff5a4e',
  ok: '#37d67a',
};

// Three sorties, one engine: same flight model, different country and different job.
export const MISSIONS = [
  {
    id: 0,
    name: 'Ring Run',
    place: 'Green Valley',
    brief: 'Thread 12 rings over the valley. Each ring pays 250 and a splash of fuel.',
    seed: 101,
    rings: 12,
    ringSpacing: 4600,
    ringRadius: 170,
    fuel: 100,
    timeLimit: 0, // no clock, the tank is the clock
    wind: 4,
    gusts: 0,
    canyon: 0,
    rain: false,
    landing: false,
    terrainAmp: 260,
  },
  {
    id: 1,
    name: 'Canyon Rush',
    place: 'Red Canyon',
    brief: '14 rings down a rock canyon, against the clock. Gusts shove you sideways.',
    seed: 202,
    rings: 14,
    ringSpacing: 4200,
    ringRadius: 140,
    fuel: 100,
    timeLimit: 240,
    wind: 9,
    gusts: 14,
    canyon: 1,
    rain: false,
    landing: false,
    terrainAmp: 420,
  },
  {
    id: 2,
    name: 'Storm Landing',
    place: 'Coastal Field',
    brief: 'Eight rings in a crosswind, then put her down on runway 27. Gear down, gentle.',
    seed: 303,
    rings: 8,
    ringSpacing: 4800,
    ringRadius: 160,
    fuel: 100,
    timeLimit: 0,
    wind: 16,
    gusts: 8,
    canyon: 0,
    rain: true,
    landing: true,
    terrainAmp: 180,
  },
];
