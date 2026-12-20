// Boot and the one loop. Input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints the result. Screens: title
// (attract flight behind it), play, paused, and the debrief after a win or
// a loss. ?seed=N fixes the course; ?shot=cover|scoop|night stages a
// screenshot scene and sets window.__shotReady once it has painted twice.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25; // a longer stall (hidden tab) is dropped, not replayed

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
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
    // Storage can be off; the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.meta);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function debriefMeta(state, best) {
  if (state.won) {
    return {
      best,
      headline: 'Town saved — runway landing complete',
      subline:
        `Town integrity ${Math.round(state.town)}% · Hull ${Math.round(state.hull * 100)}% · ` +
        `Score ${state.score} · Best ${best} · Press Enter to fly again`,
    };
  }
  const cause = state.town <= 0
    ? 'The fire reached the town'
    : state.hull <= 0
      ? 'The airframe gave out'
      : 'Out of fuel over the ridge';
  return {
    best,
    headline: cause,
    subline:
      `Reached ${state.sortieName} · Fire ${Math.round(state.firePct)}% · ` +
      `Score ${state.score} · Best ${best} · Press Enter to retry`,
  };
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let alarmCooldown = 0;

  world.reset(0);

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.start();
    world.reset(0);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Sortie 1. Skim the lake to fill the tank, then douse the fire fronts.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (world.state.won) audio.fanfare();
    announce(debriefMeta(world.state, best).headline);
  }

  function handleEvents(events) {
    for (const event of events) {
      if (event === 'scoop') audio.scoop();
      else if (event === 'drop') audio.drop();
      else if (event === 'hit') audio.hit();
      else if (event === 'miss') audio.miss();
      else if (event === 'damage') audio.damage();
      else if (event === 'reignite') audio.alarm();
      else if (event === 'sortie') announce(world.state.sortieName);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Flying.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { pitch: 0, roll: 0, throttleDelta: 0, drop: false }, true);
      return;
    }
    world.step(STEP, input.read(), false);
    handleEvents(world.state.events);
    if (world.state.over) endGame();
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
    }

    const state = world.state;
    if (screen === SCREEN_PLAY) {
      audio.update(state.plane.throttle, state.plane.speed);
      alarmCooldown -= 1 / 60;
      if ((state.fuel < 0.18 || state.hull < 0.3) && alarmCooldown <= 0) {
        audio.alarm();
        alarmCooldown = 4;
      }
    }

    const meta = screen === SCREEN_OVER
      ? debriefMeta(state, best)
      : { best, headline: '', subline: '' };
    renderer.draw(state, screen, meta);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall Seaplane. Press Enter to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
