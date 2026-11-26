// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, over and done.
//
// ?seed=N fixes the valley. ?mission=0|1|2 picks the sortie. ?shot=title|flight|
// landing|crash (with &seed=N and &mission=N) stages that scene instead of running
// the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createWorld, EVENT_CRASH, EVENT_LAND, EVENT_MISSION_DONE, EVENT_OVER, EVENT_RING } from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_GEAR,
  ACTION_MISSION_1,
  ACTION_MISSION_2,
  ACTION_MISSION_3,
  ACTION_MUTE,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_DONE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const missionParam = Number.parseInt(params.get('mission') ?? '0', 10);
const missionIndex = missionParam >= 0 && missionParam <= 2 ? missionParam : 0;

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');
let world = createWorld(missionIndex, seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, scene.selected, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let selected = missionIndex;
  let accumulator = 0;
  let last = performance.now();
  let warnAt = 0;

  function announce(message) {
    status.textContent = message;
  }

  // A fresh jet on the selected sortie, ready on the title screen's live valley.
  function resetWorld() {
    world = createWorld(selected, seed);
  }

  function startGame() {
    resetWorld();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce(`Playing ${world.state.mission.name}. Fly the rings.`);
  }

  function endGame() {
    const s = world.state;
    if (s.score > best) {
      best = s.score;
      saveBest(best);
    }
    if (s.landed || s.missionDone) {
      screen = SCREEN_DONE;
      announce(`Mission complete. Score ${s.score}. Best ${best}.`);
    } else {
      screen = SCREEN_OVER;
      announce(`Crashed. Score ${s.score}. Best ${best}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      announce(audio.isMuted() ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_MISSION_1) selected = 0;
      if (actions & ACTION_MISSION_2) selected = 1;
      if (actions & ACTION_MISSION_3) selected = 2;
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_GEAR) {
        world.state.gearDown = !world.state.gearDown;
        announce(world.state.gearDown ? 'Gear down.' : 'Gear up.');
      }
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // Over or done: Space flies the same sortie again.
    if (actions & ACTION_CONFIRM) startGame();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Attract mode: the valley flies itself behind the menu.
      world.step(STEP, { pitch: 0.08, roll: Math.sin(world.state.time * 0.3) * 0.25, throttle: 0.55 }, true);
      return;
    }
    const steer = input.steer(world.state.throttle);
    const events = world.step(STEP, steer, false);
    if (events & EVENT_RING) audio.ring();
    if (events & EVENT_MISSION_DONE) audio.land();
    if (events & EVENT_CRASH) audio.crash();
    if (events & EVENT_LAND) audio.land();
    if (events & EVENT_OVER) endGame();
    // A low-terrain warning beeps while the ground is close.
    const now = performance.now() / 1000;
    if (screen === SCREEN_PLAY && world.clearance() < 150 && now - warnAt > 0.8) {
      warnAt = now;
      audio.warn();
    }
    audio.engine(world.state.throttle, world.state.speed, screen === SCREEN_PLAY);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      audio.engine(0, 0, false);
    }
    renderer.draw(world, screen, best, selected, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the jet fly unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Skyhawk Ring Runner. Press 1, 2 or 3 to choose a sortie, Space to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
