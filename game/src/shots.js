// shots.js — the screenshot scenes behind ?shot=cover|howto|action|end.
// Each scene plays the real rules forward from a fresh game with a simple
// autopilot (steer the falling tile to a spread of columns, spell any word
// the tower offers), so the frame is what a short real game looks like and
// the same seed always gives the same frame. If no seed produces the scene,
// a hand-built tower with real letters and a real word is staged instead.
import { COLS, ROWS } from './config.js';
import { makeRng } from './random.js';
import { makeGame, updateGame, moveFalling, findWordPath, submitSelection } from './board.js';
import { spawnClearFx } from './render.js';

const SEEDS = [11, 23, 7, 42, 3, 99, 5, 17, 31, 71];

// Play forward with a dumb-but-real autopilot. Options:
//   minLen — shortest word worth submitting
//   minTiles — only start spelling once this many tiles are locked (lets
//     the tower fill first, so the cover and action frames show a real tower)
//   stopAfterSubmits — how many clears before stopping (cover: highlight next)
//   highlightAtEnd — stop with a word selected, not submitted (the cover)
//   dumbAfter — after this many clears, stop spelling and let the tower grow
//   stopOnOver — success is reaching game over (the end scene)
function lockedCount(game) {
  let n = 0;
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (game.grid[c][r]) n++;
    }
  }
  return n;
}

function playAutopilot(game, rng, layout, opts) {
  const { minLen = 3, minTiles = 0, stopAfterSubmits = 2, highlightAtEnd = false, dumbAfter = Infinity, stopOnOver = false, maxSteps = 20000 } = opts;
  let submitted = 0;
  let targetCol = Math.floor(rng() * COLS);
  let lastFalling = game.falling;
  for (let step = 0; step < maxSteps; step++) {
    if (game.status !== 'playing') {
      return { ok: stopOnOver && game.wordsFound.length >= 2, reason: 'over' };
    }
    if (game.falling) {
      if (game.falling.col < targetCol) moveFalling(game, 1);
      else if (game.falling.col > targetCol) moveFalling(game, -1);
    }
    updateGame(game, 1000 / 60, rng);
    if (game.falling !== lastFalling) {
      lastFalling = game.falling;
      targetCol = Math.floor(rng() * COLS);
      if (submitted < dumbAfter && lockedCount(game) >= minTiles) {
        const path = findWordPath(game);
        if (path && path.length >= minLen) {
          if (highlightAtEnd && submitted >= stopAfterSubmits) {
            game.selected = path.map((p) => ({ ...p }));
            return { ok: true, highlighted: path };
          }
          game.selected = path.map((p) => ({ ...p }));
          const res = submitSelection(game);
          if (res && res.ok) {
            submitted += 1;
            spawnClearFx(game, layout, res);
            // The end scene keeps playing dumb after its clears until the
            // tower tops out; other scenes stop once they have their clears.
            if (!highlightAtEnd && !stopOnOver && submitted >= stopAfterSubmits) return { ok: true, submitted };
          }
        }
      }
    }
  }
  return { ok: false, reason: 'timeout' };
}

// Hand-built tower, used only when no seed autopilots into the scene.
// Real letters, a real dictionary word, real selection/submission.
function buildFallback(name, game, layout, ui) {
  const base = makeGame(makeRng(1));
  Object.assign(game, base);
  game.status = 'playing';
  ui.screen = 'playing';
  ui.howtoOpen = false;
  const place = (col, row, letter) => {
    game.grid[col][row] = { letter, id: 500 + col * 10 + row };
  };
  const row8 = 'PUZZLE';
  const row9 = 'STARTED';
  for (let c = 0; c < 7; c++) {
    place(c, 9, row9[c]);
    if (c < 6) place(c, 8, row8[c]);
  }
  place(6, 8, 'E');
  place(2, 7, 'R');
  place(4, 7, 'A');
  game.wordsFound = [
    { word: 'STAR', points: 120 },
    { word: 'GAME', points: 95 },
    { word: 'RAIN', points: 80 },
  ];
  game.bestWord = 'STAR';
  game.bestWordScore = 120;
  game.score = 415;
  game.combo = 2;
  game.bestCombo = 2;
  game.level = 2;
  game.wordsThisLevel = 1;
  game.falling = { col: 3, letter: 'E', y: 2.5 };
  game.nextLetter = 'S';
  if (name === 'cover') {
    game.selected = [0, 1, 2, 3, 4, 5].map((col) => ({ col, row: 8 }));
    return true;
  }
  if (name === 'action') {
    game.selected = [0, 1, 2, 3, 4, 5].map((col) => ({ col, row: 8 }));
    const res = submitSelection(game);
    if (res && res.ok) spawnClearFx(game, layout, res);
    return true;
  }
  if (name === 'end') {
    for (let r = 1; r < 10; r++) {
      if (!game.grid[6][r]) place(6, r, 'O');
    }
    game.falling = { col: 6, letter: 'O', y: -0.5 };
    const endRng = makeRng(5);
    let guard = 0;
    while (game.status === 'playing' && guard++ < 2000) updateGame(game, 1000 / 60, endRng);
    if (game.status === 'over') {
      ui.screen = 'over';
      return true;
    }
    return false;
  }
  return false;
}

// Stage the named scene into the live game object and ui. Returns true when
// the scene is ready to paint, false when the name is unknown.
export function stageShot(name, game, rng, ui, layout) {
  if (name === 'howto') {
    ui.screen = 'title';
    ui.howtoOpen = true;
    game.status = 'title';
    return true;
  }
  // The cover and action frames are picked, not first-come: every seed is
  // tried and the longest highlighted/cleared word wins, so the entry shows
  // its best real moment. The end frame takes the first real game over.
  let best = null;
  let bestQuality = -1;
  for (const s of SEEDS) {
    const cand = makeGame(makeRng(s));
    cand.status = 'playing';
    const autoRng = makeRng(s + 1000);
    let res = null;
    if (name === 'cover') {
      res = playAutopilot(cand, autoRng, layout, { minLen: 3, minTiles: 18, stopAfterSubmits: 2, highlightAtEnd: true });
    } else if (name === 'action') {
      res = playAutopilot(cand, autoRng, layout, { minLen: 5, minTiles: 14, stopAfterSubmits: 1 });
    } else if (name === 'end') {
      res = playAutopilot(cand, autoRng, layout, { minLen: 3, stopAfterSubmits: 3, dumbAfter: 3, stopOnOver: true, maxSteps: 40000 });
    } else {
      return false;
    }
    if (res && res.ok) {
      if (name === 'end') {
        Object.assign(game, cand);
        ui.screen = 'over';
        ui.howtoOpen = false;
        return true;
      }
      const quality = name === 'cover'
        ? (res.highlighted ? res.highlighted.length : 0)
        : (cand.wordsFound.length ? cand.wordsFound[cand.wordsFound.length - 1].word.length : 0);
      if (quality > bestQuality) {
        bestQuality = quality;
        best = cand;
      }
    }
  }
  if (best) {
    Object.assign(game, best);
    ui.screen = 'playing';
    ui.howtoOpen = false;
    // The staged frame catches the falling tile just after spawn, above
    // the board — where it would cover the word tray. Photograph it a
    // moment later instead: at the board's top edge, inside the board.
    if (game.falling && game.falling.y < 0) game.falling.y = 0;
    return true;
  }
  return buildFallback(name, game, layout, ui);
}
