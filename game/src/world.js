// Emberfall Seaplane — the simulation. Pure rules, no DOM: the renderer
// reads state, the input module feeds intent, and every interesting thing
// that happens is named in state.events for sound and announcements.
//
// The course is a one-way valley measured in metres. A lake segment sits
// before every fire front, so the rhythm repeats: skim, fill, climb heavy,
// drop, turn back for more water while the fire spreads toward the town.

import { COURSE, PLANE, SORTIES } from './config.js';

const KNOTS_TO_MS = 0.514;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function createWorld(random) {
  const state = {
    time: 0,
    sortie: 0,
    sortieName: SORTIES[0].name,
    distance: 0,
    plane: { x: 0, alt: 160, speed: 104, heading: 352, pitch: 0, roll: 0, throttle: PLANE.cruiseThrottle },
    tank: 0,
    fuel: 1,
    hull: 1,
    firePct: 100,
    town: 100,
    score: 0,
    message: '',
    wind: 0,
    night: SORTIES[0].night,
    dropping: 0,
    scooping: false,
    over: false,
    won: false,
    fires: [],
    lakes: [],
    lakeDist: COURSE.firstLake,
    lakeLength: COURSE.lakeLength,
    townDist: 0,
    runwayDist: 0,
    events: [],
  };

  let damageCooldown = 0;
  let reigniteTimer = -1;
  let reignited = false;
  let wasScooping = false;

  function buildCourse(sortie) {
    const spec = SORTIES[sortie];
    state.fires = [];
    state.lakes = [];
    for (let i = 0; i < spec.fires; i += 1) {
      const fireDist = 2400 + i * COURSE.fireGap;
      state.lakes.push({
        dist: fireDist - 1900,
        length: COURSE.lakeLength,
      });
      state.fires.push({
        dist: fireDist,
        x: -0.55 + random() * 1.1,
        intensity: 0.85 + random() * 0.15,
        alive: true,
      });
    }
    const lastFire = state.fires[state.fires.length - 1].dist;
    state.townDist = lastFire + COURSE.townAfterLastFire;
    state.runwayDist = state.townDist + COURSE.runwayAfterTown;
    updateNextLake();
  }

  function updateNextLake() {
    const next = state.lakes.find((lake) => lake.dist + lake.length > state.distance - 200);
    if (next) {
      state.lakeDist = next.dist;
      state.lakeLength = next.length;
    }
  }

  function overLake() {
    return state.lakes.some(
      (lake) => state.distance >= lake.dist && state.distance <= lake.dist + lake.length,
    );
  }

  function liveFires() {
    return state.fires.filter((fire) => fire.alive);
  }

  function reset(sortieIndex, keepProgress = false) {
    const spec = SORTIES[sortieIndex];
    const kept = keepProgress
      ? { score: state.score, town: state.town, hull: Math.min(1, state.hull + 0.25) }
      : { score: 0, town: 100, hull: 1 };
    state.sortie = sortieIndex;
    state.sortieName = spec.name;
    state.night = spec.night;
    state.distance = 0;
    state.time = 0;
    state.plane = {
      x: 0, alt: 160, speed: 104, heading: 352,
      pitch: 0, roll: 0, throttle: PLANE.cruiseThrottle,
    };
    state.tank = 0;
    state.fuel = spec.fuel;
    state.hull = kept.hull;
    state.town = kept.town;
    state.score = kept.score;
    state.dropping = 0;
    state.scooping = false;
    state.over = false;
    state.won = false;
    state.events = [];
    state.message = spec.brief;
    damageCooldown = 0;
    reigniteTimer = -1;
    reignited = false;
    wasScooping = false;
    buildCourse(sortieIndex);
    refreshFirePct();
  }

  function refreshFirePct() {
    if (state.fires.length === 0) {
      state.firePct = 0;
      return;
    }
    const total = state.fires.reduce((sum, fire) => sum + fire.intensity, 0);
    state.firePct = (total / state.fires.length) * 100;
  }

  function hurt(amount) {
    state.hull = clamp(state.hull - amount, 0, 1);
    if (damageCooldown <= 0) {
      state.events.push('damage');
      damageCooldown = 1.2;
    }
  }

  function dropWater() {
    if (state.tank <= 0.25 || state.dropping > 0) {
      if (state.tank <= 0.25) state.message = 'Tank too low — skim the lake first';
      return;
    }
    const load = state.tank;
    state.tank = 0;
    state.dropping = PLANE.curtainSeconds;
    state.events.push('drop');
    const facing = Math.cos((state.plane.heading * Math.PI) / 180) >= 0 ? 1 : -1;
    const target = liveFires()
      .filter((fire) => {
        const ahead = (fire.dist - state.distance) * facing;
        return ahead > -180 && ahead < PLANE.dropWindow &&
          Math.abs(state.plane.x - fire.x) < 0.58;
      })
      .sort((a, b) => Math.abs(a.dist - state.distance) - Math.abs(b.dist - state.distance))[0];
    if (!target) {
      state.events.push('miss');
      state.message = 'Missed — that load fell on wet pine';
      return;
    }
    target.intensity = clamp(target.intensity - load * 1.15, 0, 1);
    state.score += Math.round(400 * load);
    state.events.push('hit');
    if (target.intensity <= 0) {
      target.alive = false;
      state.score += 600;
      state.message = 'Front doused! ' + liveFires().length + ' still burning';
      if (state.sortie === 2 && !reignited && reigniteTimer < 0) reigniteTimer = 25;
    } else {
      state.message = 'Direct hit — front collapsing, one more load';
    }
    refreshFirePct();
  }

  function objectiveMessage() {
    const live = liveFires();
    if (live.length === 0) {
      return state.sortie === 2
        ? 'All fronts out — line up on the runway lights and land slow'
        : 'Sortie complete';
    }
    const facing = Math.cos((state.plane.heading * Math.PI) / 180) >= 0 ? 1 : -1;
    if (state.tank > 0.25) {
      const next = live
        .slice()
        .sort((a, b) => Math.abs(a.dist - state.distance) - Math.abs(b.dist - state.distance))[0];
      const ahead = Math.round((next.dist - state.distance) * facing);
      return ahead >= 0
        ? 'Tank loaded — fire front ' + ahead + ' m ahead, Space to drop'
        : 'Front behind you — bank hard to turn back';
    }
    if (overLake()) return 'Over the lake — descend to skim and fill the tank';
    const lakeAhead = Math.round((state.lakeDist + state.lakeLength / 2 - state.distance) * facing);
    return lakeAhead >= 0
      ? 'Tank empty — lake ' + lakeAhead + ' m ahead, skim low to scoop'
      : 'Lake behind you — bank hard to turn back';
  }

  function attractStep(dt) {
    state.time += dt;
    state.distance += state.plane.speed * KNOTS_TO_MS * dt;
    if (state.distance > state.townDist) state.distance = 0;
    state.plane.x = Math.sin(state.time * 0.35) * 0.35;
    state.plane.roll = Math.cos(state.time * 0.35) * 0.3;
    state.plane.alt = 140 + Math.sin(state.time * 0.5) * 26;
    state.plane.pitch = Math.cos(state.time * 0.5) * 0.12;
    state.plane.heading = 352 + Math.sin(state.time * 0.35) * 14;
    state.tank = 0.7;
    state.dropping = (state.time % 6) < 1.1 ? 1.1 - (state.time % 6) : 0;
    state.scooping = false;
    updateNextLake();
  }

  function step(dt, input, attract) {
    state.events = [];
    if (attract) {
      attractStep(dt);
      return;
    }
    if (state.over) return;
    const spec = SORTIES[state.sortie];
    const plane = state.plane;
    state.time += dt;
    damageCooldown = Math.max(0, damageCooldown - dt);
    state.dropping = Math.max(0, state.dropping - dt);

    // Throttle and speed. A full tank is heavy: everything answers slower.
    const heavy = 1 - state.tank * 0.38;
    plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
    const targetSpeed = PLANE.minSpeed +
      plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
    plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.7 * heavy);
    if (state.fuel <= 0) plane.speed = Math.max(48, plane.speed - dt * 6);

    // Pitch, roll, heading, lateral position, crosswind.
    plane.pitch += (input.pitch - plane.pitch) * Math.min(1, dt * 5);
    plane.roll += (input.roll - plane.roll) * Math.min(1, dt * 4);
    const climb = plane.pitch * 34 * heavy;
    plane.alt += climb * dt;
    if (plane.speed < PLANE.minSpeed) plane.alt -= (PLANE.minSpeed - plane.speed) * dt * 0.9;
    state.wind = spec.wind * Math.sin(state.time * 0.6) +
      spec.wind * 0.6 * Math.sin(state.time * 1.7);
    // Heading is real navigation: bank to turn, and a hard bank brings the
    // plane around to re-attack a front it overshot. North (000) runs up
    // the valley toward the town; south (180) runs back to the lakes.
    plane.heading = (plane.heading + plane.roll * 42 * heavy * dt + 360) % 360;
    const headingRad = (plane.heading * Math.PI) / 180;
    const groundSpeed = plane.speed * KNOTS_TO_MS;
    state.distance = Math.max(-400, state.distance + Math.cos(headingRad) * groundSpeed * dt);
    plane.x = clamp(
      plane.x + (Math.sin(headingRad) * groundSpeed) / 420 * dt + state.wind * 0.22 * dt,
      -1.15,
      1.15,
    );

    // Fuel burn: about six minutes at cruise, faster at full throttle.
    state.fuel = clamp(state.fuel - dt * (0.0016 + plane.throttle * 0.0022), 0, 1);

    // Scooping: low, level, over water.
    state.scooping = overLake() && plane.alt <= PLANE.scoopAlt &&
      Math.abs(plane.roll) < 0.35 && state.tank < 1;
    if (state.scooping) {
      if (!wasScooping) state.events.push('scoop');
      state.tank = clamp(state.tank + dt / PLANE.tankFillSeconds, 0, 1);
      plane.speed = Math.max(PLANE.minSpeed, plane.speed - dt * 7);
      if (state.tank >= 1) state.message = 'Tank full — climb, heavy now';
    }
    wasScooping = state.scooping;

    if (input.drop) dropWater();

    // Fire spread and the town clock.
    for (const fire of liveFires()) {
      fire.intensity = clamp(fire.intensity + dt * 0.0012, 0, 1);
    }
    refreshFirePct();
    state.town = clamp(state.town - dt * state.firePct * 0.0011, 0, 100);

    // Smoke columns buffet and cook a plane that flies through them low.
    for (const fire of liveFires()) {
      const near = Math.abs(fire.dist - state.distance) < 190 &&
        Math.abs(plane.x - fire.x) < 0.42 && plane.alt < 175;
      if (near) {
        plane.alt += Math.sin(state.time * 23) * dt * 26;
        hurt(dt * 0.05);
        state.message = 'Smoke column — climb out of it!';
      }
    }

    // Reignition on the night sortie.
    if (reigniteTimer > 0) {
      reigniteTimer -= dt;
      if (reigniteTimer <= 0 && !reignited) {
        const doused = state.fires.find((fire) => !fire.alive);
        if (doused) {
          doused.alive = true;
          doused.intensity = 0.5;
          reignited = true;
          state.events.push('reignite');
          state.message = 'Embers reignited a front behind the smoke!';
          refreshFirePct();
        }
      }
    }

    // Ground, lake skim, and the runway landing.
    plane.alt = Math.min(PLANE.maxAlt, plane.alt);
    if (plane.alt <= 0) {
      const firesOut = liveFires().length === 0;
      const atRunway = Math.abs(state.distance - state.runwayDist) < 650;
      if (state.sortie === 2 && firesOut && atRunway && plane.speed < 108) {
        plane.alt = 0;
        state.won = true;
        state.over = true;
        state.score += Math.round(state.town) * 20 + Math.round(state.hull * 500);
        state.events.push('win');
        state.message = 'Touchdown. The town lights stay on tonight.';
        return;
      }
      if (overLake() && plane.speed < 126) {
        plane.alt = 4; // hull skimming the surface, scoops biting
      } else {
        hurt(0.24);
        plane.alt = 34;
        plane.speed = Math.max(PLANE.minSpeed, plane.speed - 26);
        state.message = 'Hard contact! Climb away';
      }
    }

    // Sortie progression and losing.
    if (liveFires().length === 0 && state.sortie < 2) {
      const finished = state.sortie;
      reset(finished + 1, true);
      state.events.push('sortie');
      state.message = SORTIES[finished + 1].brief;
      return;
    }
    if (state.hull <= 0 || state.town <= 0 || (state.fuel <= 0 && plane.alt < 42)) {
      state.over = true;
      state.won = false;
      state.events.push('lose');
      return;
    }

    updateNextLake();
    if (!state.scooping && state.dropping <= 0) state.message = objectiveMessage();
  }

  reset(0);
  return { state, reset, step };
}
