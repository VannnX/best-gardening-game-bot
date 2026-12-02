// Sprout Hollow's input: keyboard and mouse, read every frame. Keyboard
// movement is a held direction; the rest are edge-triggered actions the main
// loop takes once. Mouse position is reported in the game's logical pixels
// (the renderer scales the canvas to the window).

export const ACTION_USE = 1;
export const ACTION_END_DAY = 2;
export const ACTION_SHOP = 4;
export const ACTION_HELP = 8;
export const ACTION_PAUSE = 16;
export const ACTION_REFILL = 32;
export const ACTION_FERTILIZE = 64;
export const ACTION_MUTE = 128;

const TOOL_KEYS = { 1: 'seed', 2: 'can', 3: 'hand', 4: 'shovel' };

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let toolKey = null;
  let seedCycle = 0;
  const mouse = { x: -1, y: -1, clicked: null, down: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function onKeyDown(event) {
    const k = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) event.preventDefault();
    if (event.repeat) return;
    keys.add(k);
    if (k === ' ') actions |= ACTION_USE;
    else if (k === 'n') actions |= ACTION_END_DAY;
    else if (k === 'b') actions |= ACTION_SHOP;
    else if (k === 'h') actions |= ACTION_HELP;
    else if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    else if (k === 'r') actions |= ACTION_REFILL;
    else if (k === 'f') actions |= ACTION_FERTILIZE;
    else if (k === 'm') actions |= ACTION_MUTE;
    else if (TOOL_KEYS[k]) toolKey = TOOL_KEYS[k];
    else if (k === 'q') seedCycle -= 1;
    else if (k === 'e') seedCycle += 1;
  }

  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function onMouseMove(event) {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
  }

  function onMouseDown(event) {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = { x: p.x, y: p.y, button: event.button };
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function onBlur() {
    keys.clear();
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);

  return {
    mouse,
    /** Held movement direction, -1/0/1 on each axis. */
    direction() {
      const left = keys.has('a') || keys.has('arrowleft') ? -1 : 0;
      const right = keys.has('d') || keys.has('arrowright') ? 1 : 0;
      const up = keys.has('w') || keys.has('arrowup') ? -1 : 0;
      const down = keys.has('s') || keys.has('arrowdown') ? 1 : 0;
      return { x: left + right, y: up + down };
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    takeToolKey() {
      const t = toolKey;
      toolKey = null;
      return t;
    },
    takeSeedCycle() {
      const c = seedCycle;
      seedCycle = 0;
      return c;
    },
    takeClick() {
      const c = mouse.clicked;
      mouse.clicked = null;
      return c;
    },
  };
}
