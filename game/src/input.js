// SPELLFALL's input: mouse clicks pick tiles, keyboard submits, clears, hints
// and starts. One-shot presses are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_CLEAR = 2;
export const ACTION_HINT = 4;

const CONFIRM = new Set(['Space', 'Enter']);
const CLEAR = new Set(['Escape', 'Backspace']);
const HINT = new Set(['KeyH']);

export function createInput(canvas) {
  let actions = 0;
  let click = null; // {x, y} in canvas CSS pixels, taken once by the loop

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CLEAR.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CLEAR;
    } else if (HINT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_HINT;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('blur', () => {
    actions = 0;
    click = null;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last pointer click since the last call, in canvas CSS pixels. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
