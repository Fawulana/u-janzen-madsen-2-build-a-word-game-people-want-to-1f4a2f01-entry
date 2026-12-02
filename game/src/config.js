// SPELLFALL — every tuning number, colour and layout constant in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

export const COLS = 7;
export const ROWS = 8;
export const TILE = 62;
export const GAP = 6;
export const BOARD_X = 64;
export const BOARD_Y = 96;

export const WIN_SCORE = 1000;
export const WIN_WORDS = 12;
export const MIN_WORD = 3;
export const MAX_WORD = 6;

/** Falling-letter interval in ms: starts relaxed, quickens as words are cleared. */
export const DROP = { startMs: 1600, minMs: 750, stepMs: 45 };

export const SCORE = { perLetterSquared: 10, longWordBonus: 50, quakeBonus: 100 };

export const PALETTE = {
  backdrop: '#141a2e',
  panel: '#1e2642',
  panelEdge: '#39477a',
  board: '#0e1226',
  tile: '#2c3a6e',
  tileEdge: '#4d5fa8',
  selected: '#f2c94c',
  gold: '#f2b705',
  goldEdge: '#ffe08a',
  danger: '#e5534b',
  text: '#f2f4fa',
  muted: '#9aa5c7',
  accent: '#7fe0a8',
  button: '#2f6fed',
  buttonEdge: '#7aa5ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'spellfall.best';
