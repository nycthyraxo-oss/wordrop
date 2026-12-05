// Wordrop configuration: board size, timing, scoring, palette.
// One place for every number the rest of the game tunes against.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const VIEW = { w: VIEW_W, h: VIEW_H };

// Fixed simulation step (seconds) for the main loop.
export const STEP = 1 / 60;

// localStorage key for the best score.
export const BEST_KEY = 'wordrop-best';

export const COLS = 7;
export const ROWS = 10;
export const TILE = 58;
export const GAP = 6;
export const PITCH = TILE + GAP;
export const BOARD_W = COLS * PITCH - GAP;
export const BOARD_H = ROWS * PITCH - GAP;
export const BOARD_X = Math.round((VIEW_W - BOARD_W) / 2);
export const BOARD_Y = 84;

export const MIN_WORD = 3;
export const MAX_WORD = 7;
export const WORDS_PER_LEVEL = 5;

// Fall speed: milliseconds for the falling tile to drop one row.
// 700ms/row means a tile crosses the 10-row board in ~7s at level 1 —
// gentle rain, but fast enough that a tower worth spelling builds in the
// first minute. Holding ↓ drops at SOFT_DROP_MS/row instead.
export const FALL_MS_START = 700;
export const FALL_MS_FLOOR = 300;
export const FALL_MS_FACTOR = 0.88; // per level
export const SOFT_DROP_MS = 55;

// Scoring: letter values (Scrabble-like) times word length, times combo.
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5,
  L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4,
  W: 4, X: 8, Y: 4, Z: 10,
};
export const COMBO_STEP = 0.25;
export const COMBO_MAX = 2.5;

// Palette: night sky, rain of warm amber vowels and cool teal consonants.
export const COLORS = {
  skyTop: '#171634',
  skyBottom: '#262150',
  boardBg: 'rgba(255,255,255,0.055)',
  boardLine: 'rgba(255,255,255,0.14)',
  danger: '#ff5a5f',
  cream: '#fff6e5',
  dim: '#c9c7e8',
  faint: '#8f8cb8',
  vowelTop: '#ffc53d',
  vowelBottom: '#ff8a00',
  vowelInk: '#3a2400',
  consTop: '#5ad1e6',
  consBottom: '#3d6fe0',
  consInk: '#06233d',
  select: '#2ec4b6',
  selectGlow: 'rgba(46,196,182,0.55)',
  invalid: '#ff5a5f',
  valid: '#7dff9e',
  panelBg: 'rgba(10,9,32,0.72)',
  panelLine: 'rgba(255,255,255,0.16)',
  button: '#ffb627',
  buttonInk: '#2a1a00',
  button2: 'rgba(255,255,255,0.12)',
};
