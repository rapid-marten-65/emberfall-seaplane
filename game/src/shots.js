// Screenshot scenes behind ?shot=cover|scoop|night|start. Each scene puts
// the real world into a genuine mid-flight state — same simulation fields,
// same renderer — then pins the few values that make the frame read at
// thumbnail size (a water curtain mid-fall, spray at the floats, runway
// lights ahead). A fixed seed gives the same frame every time.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const NEUTRAL = { pitch: 0, roll: 0, throttleDelta: 0, drop: false };

function settle(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, NEUTRAL, false);
}

function pinPlane(state, { x, alt, speed, heading, throttle }) {
  state.plane.x = x;
  state.plane.alt = alt;
  state.plane.speed = speed;
  state.plane.heading = heading;
  state.plane.throttle = throttle;
  state.plane.pitch = 0.08;
  state.plane.roll = -0.06;
}

/** Cover: the causal chain in one frame — plane, water curtain, fire front. */
function stageCover(world) {
  world.reset(0);
  const state = world.state;
  const front = state.fires[0];
  state.distance = front.dist - 330;
  settle(world, 0.5);
  pinPlane(state, { x: front.x, alt: 118, speed: 116, heading: 342, throttle: 0.66 });
  state.tank = 0.34;
  state.fuel = 0.78;
  state.hull = 0.94;
  state.dropping = 1.05;
  state.scooping = false;
  state.firePct = 58;
  state.town = 96;
  state.score = 1450;
  state.message = 'Direct hit — front collapsing!';
  return { screen: SCREEN_PLAY, meta: { best: 0, headline: '', subline: '' } };
}

/** Scoop run: floats kissing the lake, spray fans out, tank filling. */
function stageScoop(world) {
  world.reset(0);
  const state = world.state;
  state.distance = state.lakeDist + 340;
  settle(world, 0.5);
  pinPlane(state, { x: -0.12, alt: 15, speed: 96, heading: 358, throttle: 0.74 });
  state.plane.pitch = 0.02;
  state.plane.roll = 0;
  state.tank = 0.71;
  state.fuel = 0.86;
  state.hull = 1;
  state.dropping = 0;
  state.scooping = true;
  state.firePct = 100;
  state.town = 100;
  state.score = 300;
  state.message = 'Scooping… tank filling';
  return { screen: SCREEN_PLAY, meta: { best: 0, headline: '', subline: '' } };
}

/** Night finale: ember front below, town lights and runway strip ahead. */
function stageNight(world) {
  world.reset(2);
  const state = world.state;
  const last = state.fires[state.fires.length - 1];
  for (const fire of state.fires) {
    if (fire !== last) {
      fire.intensity = 0;
      fire.alive = false;
    }
  }
  last.intensity = 0.55;
  last.alive = true;
  // Stage the finale composition: ember front close below, town lights
  // beyond it, runway strip further up the valley.
  last.dist = state.townDist - 700;
  state.distance = state.townDist - 1150;
  settle(world, 0.5);
  pinPlane(state, { x: last.x * 0.6, alt: 176, speed: 108, heading: 12, throttle: 0.58 });
  state.tank = 0.82;
  state.fuel = 0.44;
  state.hull = 0.81;
  state.dropping = 0;
  state.scooping = false;
  state.firePct = 11;
  state.town = 88;
  state.score = 6900;
  state.message = 'Last ember front — then line up on the runway lights';
  return { screen: SCREEN_PLAY, meta: { best: 0, headline: '', subline: '' } };
}

/** Title backdrop: the attract flight behind the name and controls. */
function stageStart(world) {
  world.reset(0);
  const state = world.state;
  state.distance = state.fires[0].dist - 700;
  for (let i = 0; i < Math.round(4 / STEP); i += 1) world.step(STEP, NEUTRAL, true);
  state.dropping = Math.max(state.dropping, 0.9);
  return {
    screen: SCREEN_TITLE,
    meta: { best: 0, headline: '', subline: '' },
  };
}

export function stageShot(name, world) {
  if (name === 'scoop') return stageScoop(world);
  if (name === 'night') return stageNight(world);
  if (name === 'start') return stageStart(world);
  if (name === 'end') {
    const scene = stageNight(world);
    world.state.won = true;
    world.state.over = true;
    return {
      screen: SCREEN_OVER,
      meta: {
        best: 7200,
        headline: 'Town saved — runway landing complete',
        subline: 'Town integrity 88% · Score 6900 · Press Enter to fly again',
      },
    };
  }
  return stageCover(world);
}
