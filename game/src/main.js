// Boot and the one loop: input is read every frame, the game advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. Screens: title, playing, game over, plus a
// how-to overlay that can open over any of them.
//
// ?seed=N fixes the letter rain. ?shot=cover|howto|action|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?selftest=1 runs a headless rules
// check and writes the result to window.__selftest.
import { STEP, BEST_KEY } from './config.js';
import { makeRng } from './random.js';
import { makeGame, updateGame, moveFalling, submitSelection, clearSelection } from './board.js';
import { attachKeyboard, handlePointer } from './input.js';
import { computeLayout, drawGame, spawnClearFx, spawnLandFx } from './render.js';
import { sfx, toggleMute, isMuted } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const rng = makeRng(seed);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

let game = makeGame(rng);
let layout = computeLayout(1280, 800);
const ui = { screen: 'title', howtoOpen: false, muted: false, best: readBest() };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  layout = computeLayout(canvas.width, canvas.height);
}

function startGame() {
  game = makeGame(rng);
  game.status = 'playing';
  ui.screen = 'playing';
  ui.howtoOpen = false;
  announce('Playing. Steer the falling letter, then spell words from the tower.');
}

function endGameUI() {
  ui.screen = 'over';
  if (game.score > ui.best) {
    ui.best = game.score;
    saveBest(ui.best);
  }
  sfx.gameOver();
  announce(`Game over. Final score ${game.score}. Best ${ui.best}.`);
}

function doSubmit() {
  if (ui.screen !== 'playing' || ui.howtoOpen) return;
  const levelBefore = game.level;
  const result = submitSelection(game);
  if (!result) return;
  if (result.ok) {
    spawnClearFx(game, layout, result);
    sfx.good(result.word.length);
    if (game.level > levelBefore) sfx.levelUp();
    announce(`${result.word} cleared for ${result.points} points. Score ${game.score}.`);
  } else {
    sfx.bad();
    announce(result.reason === 'short' ? 'Too short. Pick 3 or more letters.' : `"${result.word}" is not a word.`);
  }
}

const actions = {
  unlockAudio() {
    sfx.unlock();
  },
  move(dir) {
    if (ui.screen !== 'playing' || ui.howtoOpen) return;
    if (moveFalling(game, dir)) sfx.move();
  },
  moved() {
    sfx.move();
  },
  picked(kind) {
    if (kind === 'select') sfx.select();
    else sfx.deselect();
  },
  softDrop(on) {
    game.softDropping = on;
  },
  confirm() {
    if (ui.howtoOpen) {
      ui.howtoOpen = false;
      return;
    }
    if (ui.screen === 'title') startGame();
    else if (ui.screen === 'playing') doSubmit();
    else if (ui.screen === 'over') startGame();
  },
  submit() {
    doSubmit();
  },
  start() {
    startGame();
  },
  restart() {
    if (ui.screen === 'over' || ui.screen === 'title') startGame();
  },
  toggleHowto() {
    ui.howtoOpen = !ui.howtoOpen;
    sfx.click();
  },
  toggleMute() {
    ui.muted = toggleMute();
    sfx.click();
  },
  clearOrClose() {
    if (ui.howtoOpen) {
      ui.howtoOpen = false;
      return;
    }
    if (ui.screen === 'playing') clearSelection(game);
  },
};

attachKeyboard(actions);

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (canvas.width / rect.width);
  const py = (e.clientY - rect.top) * (canvas.height / rect.height);
  const vx = (px - layout.ox) / layout.scale;
  const vy = (py - layout.oy) / layout.scale;
  handlePointer(game, ui, layout, actions, vx, vy);
});

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'lock') {
      spawnLandFx(game, layout, ev.col, ev.row);
      sfx.land();
    } else if (ev.type === 'topout') {
      endGameUI();
    }
  }
}

function stepGame() {
  const events = updateGame(game, STEP * 1000, rng);
  handleEvents(events);
}

function runShot(name) {
  const staged = stageShot(name, game, rng, ui, layout);
  if (staged === false) {
    document.title = `shot failed: ${name}`;
    window.__shotReady = true;
    return;
  }
  let painted = 0;
  function paint() {
    drawGame(ctx, game, ui, layout, game.now, canvas.width, canvas.height);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (ui.screen === 'playing' && !ui.howtoOpen) {
      while (accumulator >= STEP) {
        stepGame();
        accumulator -= STEP;
        if (ui.screen !== 'playing') {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
      // Keep effects aging on the title/over screens so pops finish cleanly.
      updateGame(game, 0, rng);
    }
    drawGame(ctx, game, ui, layout, game.now, canvas.width, canvas.height);
  }

  announce('Wordrop. Press Space or click to start.');
  requestAnimationFrame(frame);
}

resize();
window.addEventListener('resize', resize);

// Test hook for the headless playtest (probe drives real key/mouse events
// and reads state through here; it never mutates the game directly).
window.__wordrop = {
  get game() {
    return game;
  },
  get ui() {
    return ui;
  },
};

// --- Headless rules check (?selftest=1) -----------------------------------
// Plays the real rules headlessly: steer, lock, spell, submit, top out.
// Writes window.__selftest = { pass, failures } and puts PASS/FAIL in the title.
if (selftest) {
  // Import selectCell dynamically for the selftest only; the game itself
  // never needs it at module scope.
  import('./board.js').then((board) => {
    const failures = [];
    const check = (name, cond) => {
      if (!cond) failures.push(name);
    };
    try {
      const tRng = makeRng(99);
      const t = makeGame(tRng);
      t.status = 'playing';
      t.falling.col = 0;
      moveFalling(t, -1);
      check('steer-left-clamp', t.falling.col === 0);
      t.falling.col = 6;
      moveFalling(t, 1);
      check('steer-right-clamp', t.falling.col === 6);
      t.falling = { col: 3, letter: 'C', y: 8.5 };
      updateGame(t, 2000, tRng);
      check('tile-locks', !!(t.grid[3][9] && t.grid[3][9].letter === 'C'));
      t.grid[3][8] = { letter: 'A', id: 901 };
      t.grid[3][7] = { letter: 'T', id: 902 };
      t.grid[5][9] = { letter: 'X', id: 903 };
      check('select-first', board.selectCell(t, 3, 9) === true);
      check('select-adjacent', board.selectCell(t, 3, 8) === true);
      check('select-nonadjacent-rejected', board.selectCell(t, 5, 9) === false);
      check('select-undo', board.selectCell(t, 3, 8) === true && t.selected.length === 1);
      board.selectCell(t, 3, 8);
      board.selectCell(t, 3, 7);
      const before = t.score;
      const res = board.submitSelection(t);
      check('submit-cat-valid', res && res.ok === true && res.word === 'CAT');
      check('score-grew', t.score > before);
      check('tiles-cleared', t.grid[3][9] === null && t.grid[3][8] === null && t.grid[3][7] === null);
      check('word-recorded', t.wordsFound.length === 1 && t.wordsFound[0].word === 'CAT');
      // Invalid word: tiles stay, combo resets.
      t.grid[0][9] = { letter: 'Z', id: 904 };
      t.grid[1][9] = { letter: 'Z', id: 905 };
      t.grid[2][9] = { letter: 'Z', id: 906 };
      board.selectCell(t, 0, 9);
      board.selectCell(t, 1, 9);
      board.selectCell(t, 2, 9);
      const bad = board.submitSelection(t);
      check('submit-zzz-invalid', bad && bad.ok === false);
      check('invalid-tiles-stay', !!(t.grid[0][9] && t.grid[1][9] && t.grid[2][9]));
      // Top-out: a tile locking in row 0 ends the game.
      for (let r = 1; r < 10; r++) t.grid[4][r] = { letter: 'E', id: 910 + r };
      t.falling = { col: 4, letter: 'E', y: -0.5 };
      updateGame(t, 2000, tRng);
      check('topout-ends-game', t.status === 'over');
      // findWordPath finds a real word on a built board.
      const t2 = makeGame(makeRng(7));
      t2.status = 'playing';
      t2.grid[0][9] = { letter: 'D', id: 920 };
      t2.grid[1][9] = { letter: 'O', id: 921 };
      t2.grid[2][9] = { letter: 'G', id: 922 };
      const path = board.findWordPath(t2);
      check('findWordPath-dog', Array.isArray(path) && path.length === 3);
    } catch (err) {
      failures.push(`selftest-crashed: ${err.message}`);
    }
    window.__selftest = { pass: failures.length === 0, failures };
    document.title = failures.length === 0 ? 'SELFTEST PASS' : `SELFTEST FAIL: ${failures.join(', ')}`;
    window.__shotReady = true;
  });
} else if (shot) {
  runShot(shot);
} else {
  runGame();
}
