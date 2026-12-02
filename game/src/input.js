// Keyboard and mouse, read once per frame. Keys are held state; clicks and the
// confirm/pause presses are one-shot actions the loop takes and clears.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

/** Keys that drive: arrows and WASD, plus Space/Enter to confirm and P/Esc to pause. */
const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

/** Build the input reader for a canvas. Logical coordinates come from render's scale. */
export function createInput(canvas, toLogical) {
  const held = new Set();
  let actions = 0;
  const clicks = [];

  function keyName(event) {
    return KEYMAP[event.code] ?? null;
  }

  window.addEventListener('keydown', (event) => {
    const name = keyName(event);
    if (name) {
      held.add(name);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const name = keyName(event);
    if (name) held.delete(name);
  });
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const logical = toLogical(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    clicks.push(logical);
  });

  return {
    /** {throttle, brake, steer} from the keys currently held down. */
    drive() {
      return {
        throttle: held.has('up'),
        brake: held.has('down'),
        steer: (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0),
      };
    },
    /** The one-shot actions pressed since the last take, then cleared. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Clicks since the last take, in logical coordinates, then cleared. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
