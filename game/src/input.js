// Keyboard and mouse flight controls.
//
//   W / ArrowUp ....... nose down is S; W climbs (stick back is S/ArrowDown
//                       for pilots, but most players expect W = up, so W
//                       climbs and S dives; arrows mirror WASD)
//   A D / ArrowLeft Right ... bank left / right
//   Shift / Ctrl ...... throttle up / down (also + and -)
//   Space ............. drop the water load
//   Mouse ............. hold and move: horizontal offset banks, vertical
//                       offset pitches; click drops
//   P or Esc .......... pause        Enter ... confirm / start
//   M ................. mute
//
// The module only reports intent; the world decides what the plane does.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const CLIMB_KEYS = new Set(['KeyW', 'ArrowUp']);
const DIVE_KEYS = new Set(['KeyS', 'ArrowDown']);
const LEFT_KEYS = new Set(['KeyA', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['KeyD', 'ArrowRight']);
const THROTTLE_UP = new Set(['ShiftLeft', 'ShiftRight', 'Equal', 'NumpadAdd']);
const THROTTLE_DOWN = new Set(['ControlLeft', 'ControlRight', 'Minus', 'NumpadSubtract']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let dropQueued = false;
  let mouseDown = false;
  let mouseX = 0.5;
  let mouseY = 0.5;

  function onKeyDown(event) {
    if (event.repeat) return;
    const code = event.code;
    if (
      CLIMB_KEYS.has(code) || DIVE_KEYS.has(code) ||
      LEFT_KEYS.has(code) || RIGHT_KEYS.has(code) ||
      code === 'Space'
    ) {
      event.preventDefault();
    }
    held.add(code);
    if (code === 'Space') dropQueued = true;
    if (code === 'Enter') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyM') actions |= ACTION_MUTE;
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onPointerDown(event) {
    mouseDown = true;
    updateMouse(event);
    actions |= ACTION_CONFIRM;
  }

  function onPointerUp(event) {
    if (mouseDown && event.button === 0) dropQueued = true;
    mouseDown = false;
  }

  function updateMouse(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) / Math.max(1, rect.width);
    mouseY = (event.clientY - rect.top) / Math.max(1, rect.height);
  }

  function onPointerMove(event) {
    if (mouseDown) updateMouse(event);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointermove', onPointerMove);

  function anyOf(codes) {
    for (const code of codes) if (held.has(code)) return true;
    return false;
  }

  return {
    /** One frame of flight intent for the world step. */
    read() {
      let pitch = (anyOf(CLIMB_KEYS) ? 1 : 0) - (anyOf(DIVE_KEYS) ? 1 : 0);
      let roll = (anyOf(RIGHT_KEYS) ? 1 : 0) - (anyOf(LEFT_KEYS) ? 1 : 0);
      if (mouseDown) {
        // Dead zone in the middle so a resting hand flies straight.
        const dx = (mouseX - 0.5) * 2;
        const dy = (0.5 - mouseY) * 2;
        if (Math.abs(dx) > 0.12) roll = Math.max(-1, Math.min(1, dx));
        if (Math.abs(dy) > 0.12) pitch = Math.max(-1, Math.min(1, dy));
      }
      const throttleDelta =
        (anyOf(THROTTLE_UP) ? 1 : 0) - (anyOf(THROTTLE_DOWN) ? 1 : 0);
      const drop = dropQueued;
      dropQueued = false;
      return { pitch, roll, throttleDelta, drop };
    },

    /** Edge-triggered UI actions since the last call, as a bit mask. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },

    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointermove', onPointerMove);
    },
  };
}
