// board.js — Wordrop's game state: the grid, the falling tile, selection,
// word submission, scoring, combo, levels, and game over. No drawing here.
import { COLS, ROWS, FALL_MS_START, FALL_MS_FLOOR, FALL_MS_FACTOR, SOFT_DROP_MS, MIN_WORD, MAX_WORD, WORDS_PER_LEVEL, COMBO_STEP, COMBO_MAX } from './config.js';
import { drawLetter } from './letters.js';
import { isWord, scoreWord } from './words.js';

let tileId = 1;

export function makeGame(rng) {
  const game = {
    grid: Array.from({ length: COLS }, () => Array(ROWS).fill(null)),
    falling: null,
    nextLetter: drawLetter(rng),
    selected: [],
    score: 0,
    combo: 0,
    bestCombo: 0,
    wordsFound: [],
    bestWord: '',
    bestWordScore: 0,
    level: 1,
    wordsThisLevel: 0,
    status: 'title', // title | playing | over
    feedback: null, // { text, kind }
    feedbackUntil: 0,
    shakeUntil: 0,
    pops: [], // { col, row, letter, born } — clearing tiles, animated by render
    floats: [], // { text, x, y, born, color } — floating score text, px coords
    particles: [], // { x, y, vx, vy, born, life, color, size }
    softDropping: false,
    overAt: 0,
    now: 0,
  };
  spawnTile(game, rng);
  return game;
}

export function fallIntervalMs(game) {
  if (game.softDropping) return SOFT_DROP_MS;
  return Math.max(FALL_MS_FLOOR, FALL_MS_START * Math.pow(FALL_MS_FACTOR, game.level - 1));
}

// The row a tile would land on in this column, or -1 when the column is full.
export function landingRow(game, col) {
  for (let r = 0; r < ROWS; r++) {
    if (game.grid[col][r]) return r - 1;
  }
  return ROWS - 1;
}

export function spawnTile(game, rng) {
  game.falling = { col: Math.floor(COLS / 2), letter: game.nextLetter, y: -1 };
  game.nextLetter = drawLetter(rng);
}

export function moveFalling(game, dir) {
  if (!game.falling || game.status !== 'playing') return false;
  const next = game.falling.col + dir;
  if (next < 0 || next >= COLS) return false;
  game.falling.col = next;
  return true;
}

// Advance the falling tile; lock it when it reaches its landing row.
// Returns events for the frame: {type:'lock', col, row, letter} and/or
// {type:'topout'} so the shell can play sounds and spawn effects.
export function updateGame(game, dtMs, rng) {
  game.now += dtMs;
  const events = [];
  // Age particles, floats, pops.
  game.particles = game.particles.filter((p) => game.now - p.born < p.life);
  game.floats = game.floats.filter((f) => game.now - f.born < 900);
  game.pops = game.pops.filter((p) => game.now - p.born < 320);
  if (game.feedback && game.now > game.feedbackUntil) game.feedback = null;
  if (game.status !== 'playing' || !game.falling) return events;

  const land = landingRow(game, game.falling.col);
  game.falling.y += dtMs / fallIntervalMs(game);
  if (land < 0) {
    // Column full: the tile hits the top line and the tower is done.
    if (game.falling.y >= 0) {
      endGame(game, 'The tower hit the top line.');
      events.push({ type: 'topout' });
    }
    return events;
  }
  if (game.falling.y >= land) lockTile(game, rng, land, events);
  return events;
}

function lockTile(game, rng, row, events) {
  const { col, letter } = game.falling;
  game.grid[col][row] = { letter, id: tileId++ };
  game.falling = null;
  events.push({ type: 'lock', col, row, letter });
  if (row === 0) {
    endGame(game, 'The tower hit the top line.');
    events.push({ type: 'topout' });
    return;
  }
  spawnTile(game, rng);
}

export function endGame(game, reason) {
  game.status = 'over';
  game.overAt = game.now;
  game.falling = null;
  game.selected = [];
  game.feedback = { text: reason, kind: 'bad' };
  game.feedbackUntil = game.now + 4000;
}

// --- Selection -----------------------------------------------------------

export function cellAt(game, col, row) {
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  return game.grid[col][row];
}

export function isSelected(game, col, row) {
  return game.selected.some((s) => s.col === col && s.row === row);
}

// Tap a locked tile: first tap starts a word, later taps must touch the last
// picked tile orthogonally. Tapping the last picked tile undoes it.
export function selectCell(game, col, row) {
  if (game.status !== 'playing') return false;
  if (!cellAt(game, col, row)) return false;
  const last = game.selected[game.selected.length - 1];
  if (last && last.col === col && last.row === row) {
    game.selected.pop();
    return true;
  }
  if (isSelected(game, col, row)) return false;
  if (game.selected.length >= MAX_WORD) return false;
  if (last) {
    const adjacent = Math.abs(last.col - col) + Math.abs(last.row - row) === 1;
    if (!adjacent) return false;
  }
  game.selected.push({ col, row });
  return true;
}

export function clearSelection(game) {
  game.selected = [];
}

export function selectedWord(game) {
  return game.selected.map((s) => cellAt(game, s.col, s.row).letter).join('');
}

function setFeedback(game, text, kind, ms = 1600) {
  game.feedback = { text, kind };
  game.feedbackUntil = game.now + ms;
}

// Submit the picked word. Valid: tiles pop, points land, combo grows.
// Invalid: shake, combo resets, tiles stay.
export function submitSelection(game) {
  if (game.status !== 'playing') return null;
  const word = selectedWord(game);
  if (word.length < MIN_WORD) {
    setFeedback(game, `Too short — pick ${MIN_WORD}+ letters`, 'bad');
    game.shakeUntil = game.now + 220;
    game.combo = 0;
    return { ok: false, word, reason: 'short' };
  }
  if (!isWord(word.toLowerCase())) {
    setFeedback(game, `"${word}" is not a word — try again`, 'bad');
    game.shakeUntil = game.now + 220;
    game.combo = 0;
    return { ok: false, word, reason: 'invalid' };
  }
  const base = scoreWord(word.toLowerCase());
  const mult = 1 + game.combo * COMBO_STEP;
  const points = Math.round(base * Math.min(mult, COMBO_MAX));
  const cells = [...game.selected];
  game.score += points;
  game.combo += 1;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.wordsFound.push({ word, points });
  if (points > game.bestWordScore) {
    game.bestWord = word;
    game.bestWordScore = points;
  }
  // Pop animation, then gravity.
  for (const s of game.selected) {
    const cell = cellAt(game, s.col, s.row);
    if (cell) game.pops.push({ col: s.col, row: s.row, letter: cell.letter, born: game.now });
    game.grid[s.col][s.row] = null;
  }
  game.selected = [];
  applyGravity(game);
  game.wordsThisLevel += 1;
  if (game.wordsThisLevel >= WORDS_PER_LEVEL) {
    game.wordsThisLevel = 0;
    game.level += 1;
    setFeedback(game, `Level ${game.level} — letters fall faster!`, 'good', 2200);
  } else {
    setFeedback(game, `+${points}  ${word}${game.combo > 1 ? `  ·  combo x${mult.toFixed(2)}` : ''}`, 'good');
  }
  return { ok: true, word, points, combo: game.combo, cells };
}

export function applyGravity(game) {
  for (let c = 0; c < COLS; c++) {
    const kept = game.grid[c].filter(Boolean);
    const col = Array(ROWS - kept.length).fill(null).concat(kept);
    game.grid[c] = col;
  }
}

// --- Autopilot -----------------------------------------------------------
// Find any valid word on the board (orthogonal path, 3-7 letters), preferring
// the longest, so scripted screenshots can play real moves.
export function findWordPath(game) {
  let best = null;
  const seen = new Set();
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function dfs(col, row, path) {
    const cell = cellAt(game, col, row);
    if (!cell) return;
    const key = `${col},${row}`;
    if (seen.has(key)) return;
    seen.add(key);
    path.push({ col, row });
    if (path.length >= MIN_WORD) {
      const word = path.map((p) => cellAt(game, p.col, p.row).letter).join('').toLowerCase();
      if (isWord(word) && (!best || path.length > best.length)) best = [...path];
    }
    if (path.length < MAX_WORD) {
      for (const [dc, dr] of dirs) dfs(col + dc, row + dr, path);
    }
    path.pop();
    seen.delete(key);
  }
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (cellAt(game, c, r)) dfs(c, r, []);
    }
  }
  return best;
}
