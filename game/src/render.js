// Emberfall Seaplane — canvas renderer. Chase view over a pine valley:
// lake, fire fronts with smoke columns, a lit town and a runway strip are
// projected by their distance ahead of the plane, the big red seaplane sits
// centre-frame, and the instrument HUD never leaves the screen.
//
// Everything is drawn from state alone (plus the screen name and a small
// meta object), so the screenshot scenes are genuine renders of this code.

import { FIELD, FONT, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HORIZON = 302;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const lerp = (a, b, t) => a + (b - a) * t;

function mixColor(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp(a >> 16, b >> 16, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const blue = Math.round(lerp(a & 255, b & 255, t));
  return 'rgb(' + r + ',' + g + ',' + blue + ')';
}

/** Deterministic hash noise for trees, stars and house windows. */
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  // --- projection -------------------------------------------------------
  // rel is metres ahead of the plane along its facing. Ground objects sit
  // lower and larger as rel shrinks; the horizon swallows the far valley.
  function groundY(rel) {
    return HORIZON + (FIELD.height - HORIZON) * (900 / (Math.max(0, rel) + 900));
  }
  function scaleAt(rel) {
    return 900 / (Math.max(0, rel) + 900);
  }
  function screenX(state, worldX, rel) {
    return FIELD.width / 2 + (worldX - state.plane.x) * 540 * scaleAt(rel);
  }
  function facingOf(state) {
    return Math.cos((state.plane.heading * Math.PI) / 180) >= 0 ? 1 : -1;
  }
  function relOf(state, dist) {
    return (dist - state.distance) * facingOf(state);
  }

  // --- sky and land -----------------------------------------------------
  function drawSky(state) {
    const night = state.night;
    const gradient = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
    gradient.addColorStop(0, mixColor('#7fb2dd', '#060d24', night));
    gradient.addColorStop(0.62, mixColor('#f6c177', '#16264d', night));
    gradient.addColorStop(1, mixColor('#ffd9a0', '#2b3a63', night));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, HORIZON + 60);

    if (night > 0.35) {
      ctx.fillStyle = 'rgba(255,255,255,' + (night - 0.3) + ')';
      for (let i = 0; i < 110; i += 1) {
        const x = hash(i * 3 + 1) * FIELD.width;
        const y = hash(i * 7 + 2) * (HORIZON - 70);
        const r = hash(i * 11) > 0.85 ? 1.8 : 1;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sun at dawn, moon at night, both low over the ridge.
    const orbX = lerp(1010, 872, night) - state.plane.x * 60;
    const orbY = lerp(238, 96, night);
    ctx.fillStyle = mixColor('#fff3c4', '#e8edf7', night);
    ctx.beginPath();
    ctx.arc(orbX, orbY, lerp(34, 24, night), 0, Math.PI * 2);
    ctx.fill();
    if (night > 0.5) {
      ctx.fillStyle = mixColor('#7fb2dd', '#060d24', night);
      ctx.beginPath();
      ctx.arc(orbX + 13, orbY - 7, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRidges(state) {
    const night = state.night;
    const layers = [
      { base: HORIZON + 6, amp: 118, color: mixColor('#5d7d8c', '#101d33', night), seed: 5, shift: 26 },
      { base: HORIZON + 26, amp: 82, color: mixColor('#33523f', '#0b1a24', night), seed: 17, shift: 54 },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.color;
      ctx.beginPath();
      ctx.moveTo(0, layer.base);
      for (let x = 0; x <= FIELD.width; x += 32) {
        const n = hash(layer.seed + Math.floor((x + state.plane.x * layer.shift) / 32));
        ctx.lineTo(x, layer.base - 26 - n * layer.amp);
      }
      ctx.lineTo(FIELD.width, layer.base);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawGround(state) {
    const night = state.night;
    const gradient = ctx.createLinearGradient(0, HORIZON, 0, FIELD.height);
    gradient.addColorStop(0, mixColor('#4a6b46', '#12241c', night));
    gradient.addColorStop(1, mixColor('#2c4a30', '#08160f', night));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, HORIZON, FIELD.width, FIELD.height - HORIZON);

    // Scrolling ground bands sell the forward speed.
    const facing = facingOf(state);
    const travelled = state.distance * facing;
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    for (let i = 0; i < 14; i += 1) {
      const rel = ((i * 240 - (travelled % 240)) + 240) % 240 + i * 0;
      const y = groundY(rel + i * 170);
      ctx.fillRect(0, y, FIELD.width, Math.max(1, 7 * scaleAt(rel + i * 170)));
    }
    // Valley walls converging to the horizon.
    ctx.fillStyle = mixColor('#274d33', '#0a1f16', night);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      const edgeX = FIELD.width / 2 + side * 640;
      const horizonX = FIELD.width / 2 + side * 300 - state.plane.x * 90;
      ctx.moveTo(edgeX, FIELD.height);
      ctx.lineTo(horizonX, HORIZON);
      ctx.lineTo(edgeX, HORIZON);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawPine(x, y, size, night) {
    ctx.fillStyle = mixColor('#1d4630', '#07180f', night);
    for (let tier = 0; tier < 3; tier += 1) {
      const w = size * (0.62 - tier * 0.16);
      const top = y - size * (0.45 + tier * 0.3);
      ctx.beginPath();
      ctx.moveTo(x - w / 2, top + size * 0.42);
      ctx.lineTo(x, top);
      ctx.lineTo(x + w / 2, top + size * 0.42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(x - size * 0.035, y - size * 0.1, size * 0.07, size * 0.1);
  }

  function drawForest(state) {
    const facing = facingOf(state);
    const baseSegment = Math.floor(state.distance / 200);
    for (let i = 16; i >= 0; i -= 1) {
      const segment = baseSegment + i * facing;
      const rel = i * 200 + 120;
      const k = scaleAt(rel);
      const y = groundY(rel);
      for (let j = 0; j < 7; j += 1) {
        const side = hash(segment * 31 + j * 7) > 0.5 ? 1 : -1;
        const worldX = side * (0.78 + hash(segment * 17 + j * 13) * 0.7);
        const x = screenX(state, worldX, rel);
        if (x < -60 || x > FIELD.width + 60) continue;
        drawPine(x, y, 150 * k * (0.8 + hash(segment + j) * 0.5), state.night);
      }
    }
  }

  function drawLake(state) {
    for (const lake of state.lakes) {
      const relNear = relOf(state, lake.dist);
      const relFar = relOf(state, lake.dist + lake.length);
      const near = Math.min(relNear, relFar);
      const far = Math.max(relNear, relFar);
      if (far < -100 || near > 4200) continue;
      const yNear = groundY(Math.max(0, near));
      const yFar = groundY(far);
      const xNear = screenX(state, -0.18, Math.max(0, near));
      const xFar = screenX(state, -0.18, far);
      const wNear = 620 * scaleAt(Math.max(0, near));
      const wFar = 620 * scaleAt(far);
      const gradient = ctx.createLinearGradient(0, yFar, 0, yNear);
      gradient.addColorStop(0, mixColor('#7fc4e8', '#1d3f63', state.night));
      gradient.addColorStop(1, mixColor('#2e86c4', '#123154', state.night));
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(xFar - wFar / 2, yFar);
      ctx.lineTo(xFar + wFar / 2, yFar);
      ctx.lineTo(xNear + wNear / 2, yNear);
      ctx.lineTo(xNear - wNear / 2, yNear);
      ctx.closePath();
      ctx.fill();
      // Sun glints on the water.
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i += 1) {
        const t = hash(i * 19 + Math.floor(lake.dist / 100));
        const y = lerp(yFar, yNear, t);
        const x = lerp(xFar, xNear, t) + (hash(i * 23) - 0.5) * wNear * 0.5;
        const len = 26 + hash(i * 29) * 60 * scaleAt(near + t * 600);
        ctx.beginPath();
        ctx.moveTo(x - len / 2, y);
        ctx.lineTo(x + len / 2, y);
        ctx.stroke();
      }
    }
  }

  function drawFireFront(state, fire) {
    const rel = relOf(state, fire.dist);
    if (rel < -260 || rel > 4600) return;
    const k = scaleAt(Math.max(0, rel));
    const baseY = groundY(Math.max(0, rel));
    const centreX = screenX(state, fire.x, Math.max(0, rel));
    const width = 660 * k;

    if (!fire.alive) {
      // Blackened scar with a thread of steam.
      ctx.fillStyle = 'rgba(18,16,14,0.85)';
      ctx.beginPath();
      ctx.ellipse(centreX, baseY, width / 2, 26 * k, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(220,230,240,0.28)';
      for (let i = 0; i < 4; i += 1) {
        const x = centreX + (hash(fire.dist + i) - 0.5) * width * 0.7;
        ctx.beginPath();
        ctx.ellipse(x, baseY - 40 * k - i * 26 * k, 30 * k, 15 * k, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    const intensity = fire.intensity;
    // Smoke column first, behind the flames.
    for (let i = 0; i < 7; i += 1) {
      const t = i / 7;
      const sway = Math.sin(state.time * 0.7 + fire.dist * 0.01 + i) * 26 * k * t;
      const x = centreX + sway + t * 90 * k;
      const y = baseY - (190 + i * 56) * k * intensity;
      const r = (34 + i * 17) * k;
      ctx.fillStyle = 'rgba(70,68,74,' + (0.34 - t * 0.2) + ')';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.25, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Scorched ground under the front.
    ctx.fillStyle = 'rgba(30,18,10,0.8)';
    ctx.beginPath();
    ctx.ellipse(centreX, baseY + 4, width / 2, 30 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    // Flame tongues: orange bodies, yellow cores, flicker by time+position.
    const tongues = 13;
    for (let i = 0; i < tongues; i += 1) {
      const t = i / (tongues - 1);
      const x = centreX - width / 2 + t * width;
      const flicker = 0.82 + 0.3 * Math.sin(state.time * 11 + i * 2.4 + fire.dist);
      const height = (190 + hash(fire.dist + i * 3) * 130) * k * intensity * flicker;
      const w = width / tongues * 1.25;
      ctx.fillStyle = PALETTE.flameEdge;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, baseY);
      ctx.quadraticCurveTo(x - w * 0.28, baseY - height * 0.62, x, baseY - height);
      ctx.quadraticCurveTo(x + w * 0.3, baseY - height * 0.58, x + w / 2, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.flameCore;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.26, baseY);
      ctx.quadraticCurveTo(x, baseY - height * 0.72, x + w * 0.26, baseY);
      ctx.closePath();
      ctx.fill();
    }
    // Rising embers.
    ctx.fillStyle = '#ffb347';
    for (let i = 0; i < 16; i += 1) {
      const cycle = (state.time * 0.35 + hash(fire.dist + i * 41)) % 1;
      const x = centreX + (hash(i * 43 + fire.dist) - 0.5) * width;
      const y = baseY - cycle * 300 * k * intensity;
      ctx.globalAlpha = 1 - cycle;
      ctx.fillRect(x, y, Math.max(1.5, 4 * k), Math.max(1.5, 4 * k));
    }
    ctx.globalAlpha = 1;
  }

  function drawTown(state) {
    const rel = relOf(state, state.townDist);
    if (rel < -400 || rel > 5200) return;
    const k = scaleAt(Math.max(0, rel));
    const baseY = groundY(Math.max(0, rel));
    for (let i = 0; i < 11; i += 1) {
      const worldX = 0.28 + (i % 6) * 0.17;
      const row = Math.floor(i / 6);
      const x = screenX(state, worldX, Math.max(0, rel) + row * 260);
      const y = baseY - row * 26 * k;
      const w = 74 * k;
      const h = (52 + hash(i * 7) * 30) * k;
      ctx.fillStyle = mixColor('#8a6f57', '#2c2f3d', state.night);
      ctx.fillRect(x - w / 2, y - h, w, h);
      ctx.fillStyle = mixColor('#6e3b2e', '#1c1e2a', state.night);
      ctx.beginPath();
      ctx.moveTo(x - w * 0.58, y - h);
      ctx.lineTo(x, y - h - 24 * k);
      ctx.lineTo(x + w * 0.58, y - h);
      ctx.closePath();
      ctx.fill();
      // Lit windows: the reason the flight matters.
      for (let win = 0; win < 4; win += 1) {
        const lit = hash(i * 13 + win * 3) > 0.3;
        ctx.fillStyle = lit
          ? 'rgba(255,205,110,' + (0.55 + state.night * 0.45) + ')'
          : 'rgba(30,36,48,0.9)';
        const wx = x - w * 0.32 + (win % 2) * w * 0.4;
        const wy = y - h * 0.72 + Math.floor(win / 2) * h * 0.36;
        ctx.fillRect(wx, wy, Math.max(2, 9 * k), Math.max(2, 11 * k));
      }
    }
    // Church spire as the town landmark.
    const spireX = screenX(state, 0.62, Math.max(0, rel));
    ctx.fillStyle = mixColor('#7d7468', '#262a38', state.night);
    ctx.fillRect(spireX - 13 * k, baseY - 118 * k, 26 * k, 118 * k);
    ctx.beginPath();
    ctx.moveTo(spireX - 17 * k, baseY - 118 * k);
    ctx.lineTo(spireX, baseY - 172 * k);
    ctx.lineTo(spireX + 17 * k, baseY - 118 * k);
    ctx.closePath();
    ctx.fill();
  }

  function drawRunway(state) {
    const relNear = relOf(state, state.runwayDist - 500);
    const relFar = relOf(state, state.runwayDist + 700);
    const near = Math.max(0, Math.min(relNear, relFar));
    const far = Math.max(relNear, relFar);
    if (far < 0 || near > 5200) return;
    const yNear = groundY(near);
    const yFar = groundY(far);
    const xNear = screenX(state, 0, near);
    const xFar = screenX(state, 0, far);
    const wNear = 300 * scaleAt(near);
    const wFar = 300 * scaleAt(far);
    ctx.fillStyle = mixColor('#3c4148', '#151a24', state.night);
    ctx.beginPath();
    ctx.moveTo(xFar - wFar / 2, yFar);
    ctx.lineTo(xFar + wFar / 2, yFar);
    ctx.lineTo(xNear + wNear / 2, yNear);
    ctx.lineTo(xNear - wNear / 2, yNear);
    ctx.closePath();
    ctx.fill();
    // Centreline dashes and the two rows of edge lights.
    for (let i = 0; i < 9; i += 1) {
      const t = i / 8;
      const rel = lerp(far, near, t);
      const y = groundY(rel);
      const x = screenX(state, 0, rel);
      const k = scaleAt(rel);
      ctx.fillStyle = 'rgba(245,245,240,0.85)';
      ctx.fillRect(x - 3 * k, y - 16 * k, 6 * k, 22 * k);
      for (const side of [-1, 1]) {
        const lx = x + side * 150 * k;
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath();
        ctx.arc(lx, y, Math.max(1.6, 5.5 * k), 0, Math.PI * 2);
        ctx.fill();
        if (state.night > 0.4) {
          ctx.fillStyle = 'rgba(255,205,120,0.22)';
          ctx.beginPath();
          ctx.arc(lx, y, Math.max(4, 15 * k), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // --- the plane ---------------------------------------------------------
  function drawWaterCurtain(state, cx, cy) {
    const strength = clamp(state.dropping / 1.2, 0, 1);
    const topWidth = 120;
    const bottomWidth = 360;
    const bottomY = cy + 190;
    const gradient = ctx.createLinearGradient(0, cy, 0, bottomY);
    gradient.addColorStop(0, 'rgba(190,230,255,' + 0.88 * strength + ')');
    gradient.addColorStop(1, 'rgba(80,170,235,' + 0.55 * strength + ')');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(cx - topWidth / 2, cy);
    ctx.lineTo(cx + topWidth / 2, cy);
    ctx.lineTo(cx + bottomWidth / 2, bottomY);
    ctx.lineTo(cx - bottomWidth / 2, bottomY);
    ctx.closePath();
    ctx.fill();
    // Falling streaks inside the curtain.
    ctx.strokeStyle = 'rgba(255,255,255,' + 0.65 * strength + ')';
    ctx.lineWidth = 3;
    for (let i = 0; i < 15; i += 1) {
      const t = i / 14;
      const xTop = cx - topWidth / 2 + t * topWidth;
      const xBottom = cx - bottomWidth / 2 + t * bottomWidth;
      const wobble = Math.sin(state.time * 17 + i * 2.1) * 5;
      ctx.beginPath();
      ctx.moveTo(xTop, cy + 6);
      ctx.lineTo(xBottom + wobble, bottomY - 8);
      ctx.stroke();
    }
    // Splash where the water lands.
    ctx.fillStyle = 'rgba(225,245,255,' + 0.8 * strength + ')';
    for (let i = 0; i < 22; i += 1) {
      const x = cx + (hash(i * 7 + Math.floor(state.time * 9)) - 0.5) * bottomWidth * 1.15;
      const y = bottomY + (hash(i * 13) - 0.5) * 26;
      ctx.beginPath();
      ctx.ellipse(x, y, 15 + hash(i) * 22, 6 + hash(i * 3) * 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlane(state) {
    const plane = state.plane;
    const cx = FIELD.width / 2 + plane.x * 46;
    const cy = 468 - clamp(plane.alt, 0, 620) * 0.16 - plane.pitch * 22;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plane.roll * 0.42);

    if (state.dropping > 0) {
      ctx.restore();
      drawWaterCurtain(state, cx, cy + 52);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(plane.roll * 0.42);
    }

    // Spray fans from the floats while scooping.
    if (state.scooping) {
      ctx.fillStyle = 'rgba(235,248,255,0.85)';
      for (const side of [-1, 1]) {
        for (let i = 0; i < 9; i += 1) {
          const spread = i / 8;
          const x = side * (58 + spread * 120);
          const y = 74 + Math.sin(spread * Math.PI) * -34 + hash(i * 5 + side) * 12;
          ctx.beginPath();
          ctx.ellipse(x, y, 17 - spread * 7, 7, side * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Wings: broad, white, red tips — the thumbnail silhouette.
    for (const side of [-1, 1]) {
      ctx.fillStyle = PALETTE.wingWhite;
      ctx.beginPath();
      ctx.moveTo(side * 26, -16);
      ctx.lineTo(side * 238, 6 + plane.pitch * -8);
      ctx.lineTo(side * 246, 26);
      ctx.lineTo(side * 30, 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.hullRed;
      ctx.beginPath();
      ctx.moveTo(side * 196, 2);
      ctx.lineTo(side * 238, 6);
      ctx.lineTo(side * 246, 26);
      ctx.lineTo(side * 202, 22);
      ctx.closePath();
      ctx.fill();
      // Wing struts down to the floats.
      ctx.strokeStyle = '#8b2a22';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(side * 96, 16);
      ctx.lineTo(side * 62, 66);
      ctx.stroke();
      // Floats.
      ctx.fillStyle = PALETTE.hullRed;
      ctx.beginPath();
      ctx.ellipse(side * 62, 76, 52, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(side * 62 - 40, 66, 80, 5);
    }

    // Fuselage, seen from behind and slightly above.
    const body = ctx.createLinearGradient(-44, 0, 44, 0);
    body.addColorStop(0, '#a51f16');
    body.addColorStop(0.5, '#e8382a');
    body.addColorStop(1, '#a51f16');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 8, 46, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    // White cheatline and tank doors on the belly.
    ctx.fillStyle = PALETTE.wingWhite;
    ctx.fillRect(-46, 26, 92, 9);
    ctx.fillStyle = '#7c1710';
    ctx.fillRect(-24, 44, 48, 16);
    // Cockpit glass.
    ctx.fillStyle = mixColor('#bfe3f5', '#274a73', state.night);
    ctx.beginPath();
    ctx.ellipse(0, -34, 27, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-9, -40, 10, 6, -0.5, 0, Math.PI * 2);
    ctx.fill();
    // Tail fin and stabilisers.
    ctx.fillStyle = PALETTE.hullRed;
    ctx.beginPath();
    ctx.moveTo(-7, -58);
    ctx.lineTo(0, -104);
    ctx.lineTo(9, -58);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wingWhite;
    ctx.fillRect(-3, -102, 7, 20);
    for (const side of [-1, 1]) {
      ctx.fillStyle = PALETTE.wingWhite;
      ctx.beginPath();
      ctx.moveTo(side * 8, -52);
      ctx.lineTo(side * 86, -40);
      ctx.lineTo(side * 88, -28);
      ctx.lineTo(side * 10, -36);
      ctx.closePath();
      ctx.fill();
    }
    // Propeller blur disc ahead of the nose.
    ctx.fillStyle = 'rgba(30,30,36,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, -52, 58, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,26,0.5)';
    ctx.lineWidth = 3;
    const propAngle = state.time * 46;
    for (let i = 0; i < 3; i += 1) {
      const a = propAngle + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.lineTo(Math.cos(a) * 56, -52 + Math.sin(a) * 12);
      ctx.stroke();
    }
    // Navigation lights, glowing after dark.
    const lights = [
      { x: -246, y: 16, color: '#ff3b30' },
      { x: 246, y: 16, color: '#35e065' },
      { x: 0, y: -100, color: '#ffffff' },
    ];
    for (const light of lights) {
      if (state.night > 0.3) {
        ctx.fillStyle = light.color + '44';
        ctx.beginPath();
        ctx.arc(light.x, light.y, 15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = light.color;
      ctx.beginPath();
      ctx.arc(light.x, light.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Damage smoke trail.
    if (state.hull < 0.42) {
      for (let i = 0; i < 6; i += 1) {
        const t = (state.time * 0.8 + i / 6) % 1;
        ctx.fillStyle = 'rgba(40,40,44,' + (0.5 - t * 0.4) + ')';
        ctx.beginPath();
        ctx.ellipse(-14 - t * 30, -30 + t * 90, 10 + t * 26, 8 + t * 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // --- HUD ---------------------------------------------------------------
  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
  }

  function gauge(x, y, label, value, unit, fraction, color) {
    panel(x, y, 148, 86);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 15px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 14, y + 24);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 34px ' + FONT;
    ctx.fillText(value, x + 14, y + 60);
    const valueWidth = ctx.measureText(value).width;
    ctx.font = '600 14px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(unit, x + 18 + valueWidth, y + 60);
    // Tick arc and needle, like a flown instrument.
    const cx = x + 118;
    const cy = y + 52;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 21, Math.PI * 0.75, Math.PI * 2.25);
    ctx.stroke();
    for (let i = 0; i <= 4; i += 1) {
      const a = Math.PI * 0.75 + (i / 4) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17);
      ctx.lineTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22);
      ctx.stroke();
    }
    const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needle) * 18, cy + Math.sin(needle) * 18);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function bar(x, y, label, fraction, color, text) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 14px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(x + 62, y - 9, 150, 15, 7);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 62, y - 9, Math.max(0, 150 * clamp(fraction, 0, 1)), 15, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 14px ' + FONT;
    ctx.fillText(text, x + 220, y + 4);
  }

  function drawHud(state) {
    const plane = state.plane;
    const altFeet = Math.round(plane.alt * 3.281);
    gauge(18, 16, 'ALT', String(altFeet), 'ft', plane.alt / 620, '#7fd4ff');
    gauge(178, 16, 'SPD', String(Math.round(plane.speed)), 'kt', plane.speed / 180, '#ffd23f');
    const heading = String(Math.round(plane.heading) % 360).padStart(3, '0');
    gauge(338, 16, 'HDG', heading + '°', '', plane.heading / 360, '#9fe870');

    panel(958, 16, 304, 128);
    const flash = Math.sin(state.time * 9) > 0;
    bar(976, 44, 'TANK', state.tank, '#3fa9e0', Math.round(state.tank * 100) + '%');
    bar(976, 74, 'FUEL', state.fuel,
      state.fuel < 0.18 && flash ? PALETTE.warn : '#f2a93b',
      Math.round(state.fuel * 100) + '%');
    bar(976, 104, 'FIRE', state.firePct / 100, PALETTE.flameEdge,
      Math.round(state.firePct) + '%');
    bar(976, 134, 'TOWN', state.town / 100, '#58c472', Math.round(state.town) + '%');

    // Sortie and score, top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,14,24,0.55)';
    ctx.beginPath();
    ctx.roundRect(496, 16, 288, 58, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 21px ' + FONT;
    ctx.fillText(state.sortieName, FIELD.width / 2, 42);
    ctx.font = '600 16px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Score ' + state.score, FIELD.width / 2, 65);

    // Warning lamp.
    if (state.fuel < 0.18 || state.hull < 0.3) {
      if (flash) {
        ctx.fillStyle = PALETTE.warn;
        ctx.beginPath();
        ctx.arc(640, 104, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '900 16px ' + FONT;
        ctx.fillText('!', 640, 110);
      }
      ctx.fillStyle = PALETTE.warn;
      ctx.font = '800 17px ' + FONT;
      ctx.fillText(state.fuel < 0.18 ? 'LOW FUEL' : 'HULL DAMAGE', 640, 134);
    }

    // Objective line along the bottom.
    if (state.message) {
      ctx.font = '700 21px ' + FONT;
      const width = ctx.measureText(state.message).width + 44;
      ctx.fillStyle = 'rgba(8,14,24,0.62)';
      ctx.beginPath();
      ctx.roundRect(FIELD.width / 2 - width / 2, 664, width, 40, 20);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(state.message, FIELD.width / 2, 692);
    }
  }

  // --- screens -----------------------------------------------------------
  function drawTitle(state, meta) {
    ctx.fillStyle = 'rgba(5,10,20,0.34)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 76px ' + FONT;
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 18;
    ctx.fillText('EMBERFALL SEAPLANE', FIELD.width / 2, 128);
    ctx.shadowBlur = 0;
    ctx.font = '700 27px ' + FONT;
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('Scoop the lake. Douse the wildfire. Save the town.', FIELD.width / 2, 172);

    panel(340, 500, 600, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 20px ' + FONT;
    const lines = [
      'W/S climb & dive · A/D bank · Shift/Ctrl throttle',
      'Space drops the water load · mouse steers, release drops',
      'Skim the lake low to fill the tank — heavy planes climb slow',
      meta.best > 0 ? 'Best score ' + meta.best : 'Three sorties: dawn, crosswind, night landing',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 544 + i * 32));
    ctx.font = '900 26px ' + FONT;
    ctx.fillStyle = '#7fd4ff';
    ctx.fillText('Press Enter to fly', FIELD.width / 2, 452);
  }

  function drawOverlay(headline, subline) {
    ctx.fillStyle = 'rgba(5,10,20,0.52)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(290, 262, 700, 190);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '900 40px ' + FONT;
    ctx.fillText(headline, FIELD.width / 2, 336);
    ctx.font = '600 20px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    // Wrap the debrief line by hand at a readable width.
    const words = subline.split(' ');
    let line = '';
    let y = 384;
    for (const word of words) {
      if (ctx.measureText(line + ' ' + word).width > 620 && line) {
        ctx.fillText(line, FIELD.width / 2, y);
        y += 30;
        line = word;
      } else {
        line = line ? line + ' ' + word : word;
      }
    }
    if (line) ctx.fillText(line, FIELD.width / 2, y);
  }

  function draw(state, screen, meta) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawSky(state);
    drawRidges(state);
    drawGround(state);
    drawLake(state);
    drawRunway(state);
    drawTown(state);
    // Far fronts first so near flames overlap correctly.
    const fires = state.fires
      .slice()
      .sort((a, b) => Math.abs(relOf(state, b.dist)) - Math.abs(relOf(state, a.dist)));
    for (const fire of fires) drawFireFront(state, fire);
    drawForest(state);
    drawPlane(state);

    if (screen === SCREEN_TITLE) drawTitle(state, meta);
    else {
      drawHud(state);
      if (screen === SCREEN_PAUSED) {
        drawOverlay('Paused', 'Press P or Enter to keep flying · M toggles sound');
      } else if (screen === SCREEN_OVER) {
        drawOverlay(meta.headline, meta.subline);
      }
    }
  }

  return { draw };
}
