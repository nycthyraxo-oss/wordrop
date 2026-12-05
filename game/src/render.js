// render.js — all Canvas 2D drawing for Wordrop, plus the layout math the
// input layer hit-tests against. One view space (1280x800) is scaled to fit
// any canvas, so screenshots and play look identical at any size.
import { COLS, ROWS, VIEW, TILE, PITCH, BOARD_X, BOARD_Y, BOARD_W, BOARD_H, LETTER_VALUES, WORDS_PER_LEVEL } from './config.js';
import { isVowel } from './letters.js';
import { landingRow, isSelected, selectedWord } from './board.js';

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// Deterministic star field (fixed pattern, never flickers between frames).
const STARS = Array.from({ length: 80 }, (_, i) => ({
  x: (i * 137.5 + 31) % VIEW.w,
  y: (i * 89.3 + 17) % VIEW.h,
  r: 0.6 + ((i * 7) % 10) / 9,
  a: 0.25 + ((i * 13) % 10) / 22,
}));
const CLOUDS = [];
// The moon hangs in the sky strip above the right panel (its halo just
// touches the panel's top edge); clouds were cut — behind the panels they
// only read as grey smudges.

export function computeLayout(canvasW, canvasH) {
  const scale = Math.min(canvasW / VIEW.w, canvasH / VIEW.h);
  const ox = (canvasW - VIEW.w * scale) / 2;
  const oy = (canvasH - VIEW.h * scale) / 2;
  const board = { x: BOARD_X, y: BOARD_Y, w: BOARD_W, h: BOARD_H, pitch: PITCH, tile: TILE };
  return {
    scale, ox, oy,
    board,
    leftPanel: { x: 24, y: 24, w: 371, h: 752 },
    rightPanel: { x: 885, y: 72, w: 371, h: 704 },
    tray: { x: BOARD_X, y: 36, w: BOARD_W, h: 40 },
    buttons: {
      left: { x: 419, y: 726, w: 81, h: 48 },
      submit: { x: 508, y: 726, w: 264, h: 48 },
      right: { x: 780, y: 726, w: 81, h: 48 },
      howto: { x: 1168, y: 16, w: 44, h: 44 },
      mute: { x: 1220, y: 16, w: 44, h: 44 },
      start: { x: 490, y: 600, w: 300, h: 56 },
      again: { x: 490, y: 556, w: 300, h: 56 },
      closeHowto: { x: 850, y: 128, w: 44, h: 44 },
    },
    howtoPanel: { x: 340, y: 110, w: 600, h: 580 },
    titlePanel: { x: 340, y: 90, w: 600, h: 620 },
    overPanel: { x: 380, y: 150, w: 520, h: 500 },
  };
}

export function cellCenter(layout, col, row) {
  return {
    x: layout.board.x + col * PITCH + TILE / 2,
    y: layout.board.y + row * PITCH + TILE / 2,
  };
}

// --- Effects (spawned by main.js after board events) ----------------------

export function spawnClearFx(game, layout, result) {
  for (const cell of result.cells) {
    const c = cellCenter(layout, cell.col, cell.row);
    const colors = ['#ffc53d', '#5ad1e6', '#2ec4b6', '#fff6e5'];
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2 + (cell.col + cell.row) * 0.3;
      const speed = 60 + (i % 4) * 45;
      game.particles.push({
        x: c.x, y: c.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
        born: game.now, life: 500 + (i % 3) * 120,
        color: colors[i % colors.length], size: 3 + (i % 3) * 2,
      });
    }
  }
  game.floats.push({
    text: `+${result.points}  ${result.word}`,
    x: layout.board.x + layout.board.w / 2,
    y: layout.board.y + 150,
    born: game.now, color: '#2ec4b6',
  });
}

export function spawnLandFx(game, layout, col, row) {
  const c = cellCenter(layout, col, row);
  for (let i = 0; i < 4; i++) {
    game.particles.push({
      x: c.x + (i - 1.5) * 12, y: c.y + TILE / 2,
      vx: (i - 1.5) * 30, vy: -30 - i * 8,
      born: game.now, life: 260,
      color: '#8a86c9', size: 3,
    });
  }
}

// --- Drawing helpers ------------------------------------------------------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function tileGradient(ctx, x, y, vowel) {
  const g = ctx.createLinearGradient(x, y, x, y + TILE);
  if (vowel) {
    g.addColorStop(0, '#ffc53d');
    g.addColorStop(1, '#ff8a00');
  } else {
    g.addColorStop(0, '#5ad1e6');
    g.addColorStop(1, '#3d6fe0');
  }
  return g;
}

function drawTile(ctx, x, y, size, letter, opts = {}) {
  const { selected = false, falling = false, alpha = 1, scale = 1 } = opts;
  const cx = x + size / 2;
  const cy = y + size / 2;
  const w = size * scale;
  const h = size * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (falling) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
  }
  if (selected) {
    ctx.shadowColor = '#2ec4b6';
    ctx.shadowBlur = 18;
  }
  rr(ctx, cx - w / 2, cy - h / 2, w, h, 10 * scale);
  ctx.fillStyle = tileGradient(ctx, cx - w / 2, cy - h / 2, isVowel(letter));
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = selected ? 3.5 : 1.5;
  ctx.strokeStyle = selected ? '#2ec4b6' : 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.fillStyle = isVowel(letter) ? '#231303' : '#06283a';
  ctx.font = `800 ${Math.round(30 * scale)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, cx, cy + 1);
  ctx.font = `700 ${Math.round(11 * scale)}px ${FONT}`;
  ctx.fillStyle = isVowel(letter) ? 'rgba(35,19,3,0.75)' : 'rgba(6,40,58,0.75)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(String(LETTER_VALUES[letter] || 1), cx + w / 2 - 6 * scale, cy + h / 2 - 5 * scale);
  ctx.restore();
}

function drawButton(ctx, rect, labelText, opts = {}) {
  const { fill = '#2ec4b6', text = '#062a26', fontSize = 20, disabled = false } = opts;
  ctx.save();
  if (disabled) ctx.globalAlpha = 0.45;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.fillStyle = text;
  ctx.font = `800 ${fontSize}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.restore();
}

function label(ctx, text, x, y, color = '#8a86c9', size = 13, align = 'left') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
  ctx.restore();
}


// --- Screens ----------------------------------------------------------------

function drawBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#171634');
  g.addColorStop(0.55, '#262150');
  g.addColorStop(1, '#14132b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Moon.
  ctx.save();
  ctx.fillStyle = 'rgba(255,246,229,0.9)';
  ctx.beginPath();
  ctx.arc(1075, 34, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,246,229,0.25)';
  ctx.beginPath();
  ctx.arc(1075, 34, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  for (const s of STARS) {
    ctx.fillStyle = `rgba(255,246,229,${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (const c of CLOUDS) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLeftPanel(ctx, game, layout) {
  const p = layout.leftPanel;
  ctx.save();
  rr(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const x = p.x + 24;
  ctx.fillStyle = '#fff6e5';
  ctx.font = `800 54px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('WORDROP', x, 96);
  ctx.fillStyle = '#c9c6f2';
  ctx.font = `400 15px ${FONT}`;
  ctx.fillText('Letters rain from the sky —', x, 124);
  ctx.fillText('catch them, stack them, spell', x, 146);
  ctx.fillText('words before the tower', x, 168);
  ctx.fillText('reaches the top.', x, 190);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(x, 210);
  ctx.lineTo(p.x + p.w - 24, 210);
  ctx.stroke();

  label(ctx, 'SCORE', x, 248, '#8a86c9', 13);
  ctx.fillStyle = '#fff6e5';
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText(String(game.score), x, 300);
  label(ctx, `LEVEL ${game.level}`, x, 336, '#8a86c9', 13);
  const barX = x, barY = 348, barW = p.w - 48, barH = 12;
  rr(ctx, barX, barY, barW, barH, 6);
  ctx.fillStyle = '#2c2a55';
  ctx.fill();
  rr(ctx, barX, barY, barW * (game.wordsThisLevel / WORDS_PER_LEVEL), barH, 6);
  ctx.fillStyle = '#2ec4b6';
  ctx.fill();
  label(ctx, `${game.wordsThisLevel}/${WORDS_PER_LEVEL} words to Level ${game.level + 1}`, x, 382, '#8a86c9', 13);

  label(ctx, 'COMBO', x, 424, '#8a86c9', 13);
  const mult = 1 + Math.min(game.combo, 6) * 0.25;
  ctx.fillStyle = game.combo > 1 ? '#2ec4b6' : '#fff6e5';
  ctx.font = `800 32px ${FONT}`;
  ctx.fillText(`x${mult.toFixed(2)}`, x, 458);
  label(ctx, game.combo > 0 ? `${game.combo} clear${game.combo > 1 ? 's' : ''} in a row` : 'clear words back-to-back to grow it', x, 482, '#8a86c9', 13);

  label(ctx, 'BEST WORD', x, 524, '#8a86c9', 13);
  ctx.fillStyle = '#ffc53d';
  ctx.font = `800 28px ${FONT}`;
  ctx.fillText(game.bestWord ? `${game.bestWord}  +${game.bestWordScore}` : '—', x, 556);

  label(ctx, 'NEXT LETTER', x, 598, '#8a86c9', 13);
  drawTile(ctx, x, 612, TILE, game.nextLetter);
  label(ctx, 'falls right after this one', x + TILE + 14, 648, '#8a86c9', 13);

  label(ctx, '← → move   ·   ↓ drop faster', x, 706, '#8a86c9', 13);
  label(ctx, 'Click tiles to spell · Enter to submit', x, 728, '#8a86c9', 13);
  label(ctx, 'H help   ·   M sound   ·   Esc clear pick', x, 750, '#8a86c9', 13);
  ctx.restore();
}

function drawRightPanel(ctx, game, layout) {
  const p = layout.rightPanel;
  ctx.save();
  rr(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const x = p.x + 24;
  label(ctx, `WORDS FOUND  (${game.wordsFound.length})`, x, 108, '#8a86c9', 13);
  const recent = [...game.wordsFound].slice(-12).reverse();
  if (recent.length === 0) {
    label(ctx, 'No words yet —', x, 150, '#c9c6f2', 15);
    label(ctx, 'spell your first!', x, 174, '#c9c6f2', 15);
  } else {
    ctx.font = `700 17px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    recent.forEach((w, i) => {
      const y = 148 + i * 26;
      ctx.fillStyle = '#fff6e5';
      ctx.textAlign = 'left';
      ctx.fillText(w.word, x, y);
      ctx.fillStyle = '#2ec4b6';
      ctx.textAlign = 'right';
      ctx.fillText(`+${w.points}`, x + p.w - 48, y);
    });
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(x, 480);
  ctx.lineTo(p.x + p.w - 24, 480);
  ctx.stroke();
  label(ctx, 'HOW TO PLAY', x, 514, '#8a86c9', 13);
  ctx.fillStyle = '#c9c6f2';
  ctx.font = `400 14px ${FONT}`;
  ctx.textAlign = 'left';
  const lines = [
    '1. Steer each falling letter with ← →',
    '    or click a column.',
    '2. Click landed tiles to spell a word',
    '    (3–7 letters).',
    '3. Enter / SUBMIT clears it. Longer and',
    '    rarer letters pay more.',
    '4. Chain clears for a combo. Tower hits',
    '    the red TOP LINE and the game is over.',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, x, 542 + i * 22));
  ctx.restore();
}

function drawTray(ctx, game, layout) {
  const t = layout.tray;
  ctx.save();
  if (game.feedback) {
    ctx.fillStyle = game.feedback.kind === 'good' ? '#2ec4b6' : '#ff5a5f';
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(game.feedback.text, t.x + t.w / 2, t.y + t.h / 2);
    ctx.restore();
    return;
  }
  const word = selectedWord(game);
  if (word) {
    const size = 32;
    const gap = 4;
    const total = word.length * (size + gap) - gap;
    let x = t.x + t.w / 2 - total / 2;
    const y = t.y + (t.h - size) / 2;
    for (const ch of word) {
      drawTile(ctx, x, y, size, ch, { selected: true });
      x += size + gap;
    }
    if (word.length >= 3) {
      ctx.fillStyle = '#2ec4b6';
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('↵ SUBMIT', x + 10, t.y + t.h / 2);
    }
  } else {
    ctx.fillStyle = '#8a86c9';
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Click landed tiles to spell a word — 3+ letters', t.x + t.w / 2, t.y + t.h / 2);
  }
  ctx.restore();
}

function drawBoard(ctx, game, layout, now) {
  const b = layout.board;
  ctx.save();
  if (now < game.shakeUntil) {
    ctx.translate(Math.sin(now / 25) * 4, 0);
  }
  rr(ctx, b.x - 6, b.y - 6, b.w + 12, b.h + 12, 14);
  ctx.fillStyle = '#1b1940';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Empty cell slots.
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      rr(ctx, b.x + c * PITCH, b.y + r * PITCH, TILE, TILE, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fill();
    }
  }
  // Danger line: the top edge of the board.
  const tallest = tallestColumn(game);
  const nearTop = tallest <= 2;
  ctx.save();
  ctx.setLineDash([10, 7]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = nearTop && Math.floor(now / 300) % 2 === 0 ? '#ff8a8f' : '#ff5a5f';
  ctx.beginPath();
  ctx.moveTo(b.x, b.y - 1);
  ctx.lineTo(b.x + b.w, b.y - 1);
  ctx.stroke();
  ctx.restore();
  label(ctx, '▲ TOP LINE', b.x, b.y - 12, '#ff5a5f', 13);
  // Column guide + landing ghost for the falling tile.
  if (game.falling && game.status === 'playing') {
    const f = game.falling;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(b.x + f.col * PITCH, b.y, TILE, b.h);
    const land = landingRow(game, f.col);
    if (land >= 0) {
      rr(ctx, b.x + f.col * PITCH, b.y + land * PITCH, TILE, TILE, 10);
      ctx.strokeStyle = 'rgba(138,134,201,0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // Locked tiles.
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const cell = game.grid[c][r];
      if (!cell) continue;
      drawTile(ctx, b.x + c * PITCH, b.y + r * PITCH, TILE, cell.letter, {
        selected: isSelected(game, c, r),
      });
    }
  }
  // Selection path, drawn OVER the tiles so the link between picked tiles
  // reads clearly (under them it hid in the 6px gaps).
  if (game.selected.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(46,196,182,0.95)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#2ec4b6';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    game.selected.forEach((s, i) => {
      const c = cellCenter(layout, s.col, s.row);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
    ctx.restore();
  }
  // Falling tile.
  if (game.falling && game.status === 'playing') {
    const f = game.falling;
    drawTile(ctx, b.x + f.col * PITCH, b.y + f.y * PITCH, TILE, f.letter, { falling: true });
  }
  // Clearing pops.
  for (const p of game.pops) {
    const t = (now - p.born) / 320;
    if (t < 0 || t > 1) continue;
    const scale = 1 + 0.35 * (1 - t);
    const alpha = 1 - t;
    drawTile(ctx, b.x + p.col * PITCH, b.y + p.row * PITCH - 30 * t, TILE, p.letter, { alpha, scale });
  }
  // Particles (analytic motion: position from age, no stored velocity state).
  for (const p of game.particles) {
    const age = (now - p.born) / 1000;
    if (age < 0) continue;
    const life = p.life / 1000;
    const a = Math.max(0, 1 - age / life);
    const x = p.x + p.vx * age;
    const y = p.y + p.vy * age + 150 * age * age;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size);
    ctx.restore();
  }
  // Floating score text.
  for (const f of game.floats) {
    const age = (now - f.born) / 1000;
    if (age < 0 || age > 0.9) continue;
    ctx.save();
    ctx.globalAlpha = 1 - age / 0.9;
    ctx.fillStyle = f.color;
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(f.text, f.x, f.y - 44 * age);
    ctx.restore();
  }
  ctx.restore();
}

function tallestColumn(game) {
  let min = ROWS;
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (game.grid[c][r]) {
        min = Math.min(min, r);
        break;
      }
    }
  }
  return min;
}

const RULES_LINES = [
  'HOW TO PLAY',
  '• Steer the falling letter: ← → keys or click a column.',
  '• Click landed tiles to spell a word — 3 to 7 letters.',
  '• Enter or SUBMIT clears it. Longer and rarer letters pay more.',
  '• Chain clears to grow your combo multiplier (up to x2.5).',
  '• If the tower touches the red TOP LINE, the game is over.',
  '• Vowels glow amber, consonants glow teal.',
  '',
  'CONTROLS',
  '← → / A D — steer the falling letter',
  '↓ / S — drop faster',
  'Click a tile — pick it for your word (tap again to undo)',
  'Click an empty column — steer the falling letter there',
  'Enter / Space — submit the word',
  'Esc — clear your pick  ·  H — help  ·  M — sound  ·  R — restart',
  '',
  'THE TWIST',
  'Every letter is a falling tile. You place the rain — then',
  'spell words from the tower you built. Long words clear',
  'more of the tower; a bad guess only costs your combo.',
];

function drawHowto(ctx, layout) {
  const p = layout.howtoPanel;
  ctx.save();
  ctx.fillStyle = 'rgba(10,9,30,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  rr(ctx, p.x, p.y, p.w, p.h, 18);
  ctx.fillStyle = '#1e1c44';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fff6e5';
  ctx.font = `800 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('HOW TO PLAY', VIEW.w / 2, p.y + 62);
  ctx.fillStyle = '#c9c6f2';
  ctx.font = `400 16px ${FONT}`;
  ctx.textAlign = 'left';
  let y = p.y + 106;
  for (const ln of RULES_LINES) {
    if (ln === 'HOW TO PLAY' || ln === 'CONTROLS' || ln === 'THE TWIST') {
      ctx.fillStyle = '#2ec4b6';
      ctx.font = `800 15px ${FONT}`;
    } else if (ln === '') {
      y += 8;
      continue;
    } else {
      ctx.fillStyle = '#c9c6f2';
      ctx.font = `400 16px ${FONT}`;
    }
    ctx.fillText(ln, p.x + 36, y);
    y += 24;
  }
  drawButton(ctx, layout.buttons.closeHowto, '✕', { fill: '#2c2a55', text: '#fff6e5', fontSize: 18 });
  ctx.restore();
}

function drawTitle(ctx, game, ui, layout) {
  const p = layout.titlePanel;
  ctx.save();
  ctx.fillStyle = 'rgba(10,9,30,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  rr(ctx, p.x, p.y, p.w, p.h, 18);
  ctx.fillStyle = '#1e1c44';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fff6e5';
  ctx.font = `800 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('WORDROP', VIEW.w / 2, p.y + 104);
  ctx.fillStyle = '#c9c6f2';
  ctx.font = `400 18px ${FONT}`;
  ctx.fillText('Letters rain from the sky — catch them,', VIEW.w / 2, p.y + 144);
  ctx.fillText('stack them, spell words before the tower', VIEW.w / 2, p.y + 170);
  ctx.fillText('reaches the top.', VIEW.w / 2, p.y + 196);
  ctx.fillStyle = '#c9c6f2';
  ctx.font = `400 16px ${FONT}`;
  ctx.textAlign = 'left';
  const lines = [
    '• Steer the falling letter: ← → keys or click a column.',
    '• Click landed tiles to spell a word — 3 to 7 letters.',
    '• Enter or SUBMIT clears it. Longer and rarer letters pay more.',
    '• Chain clears to grow your combo multiplier (up to x2.5).',
    '• If the tower touches the red TOP LINE, the game is over.',
    '• Vowels glow amber, consonants glow teal.',
  ];
  let y = p.y + 246;
  for (const ln of lines) {
    ctx.fillText(ln, p.x + 44, y);
    y += 28;
  }
  drawButton(ctx, layout.buttons.start, '▶  START', { fill: '#2ec4b6', text: '#062a26', fontSize: 24 });
  if (ui.best > 0) {
    ctx.fillStyle = '#8a86c9';
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Best score: ${ui.best}`, VIEW.w / 2, p.y + p.h - 18);
  }
  ctx.restore();
}

function drawGameOver(ctx, game, layout) {
  const p = layout.overPanel;
  ctx.save();
  ctx.fillStyle = 'rgba(10,9,30,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  rr(ctx, p.x, p.y, p.w, p.h, 18);
  ctx.fillStyle = '#1e1c44';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,90,95,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ff5a5f';
  ctx.font = `800 48px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('GAME OVER', VIEW.w / 2, p.y + 88);
  ctx.fillStyle = '#c9c6f2';
  ctx.font = `400 16px ${FONT}`;
  ctx.fillText('The tower hit the top line.', VIEW.w / 2, p.y + 122);
  label(ctx, 'FINAL SCORE', VIEW.w / 2, p.y + 172, '#8a86c9', 13, 'center');
  ctx.fillStyle = '#ffc53d';
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText(String(game.score), VIEW.w / 2, p.y + 228);
  ctx.fillStyle = '#fff6e5';
  ctx.font = `400 19px ${FONT}`;
  const stats = [
    `Words found: ${game.wordsFound.length}`,
    `Best word: ${game.bestWord ? `${game.bestWord} (+${game.bestWordScore})` : '—'}`,
    `Best combo: x${(1 + Math.min(game.bestCombo, 6) * 0.25).toFixed(2)}`,
    `Level reached: ${game.level}`,
  ];
  stats.forEach((s, i) => ctx.fillText(s, VIEW.w / 2, p.y + 272 + i * 30));
  drawButton(ctx, layout.buttons.again, '↻  PLAY AGAIN', { fill: '#2ec4b6', text: '#062a26', fontSize: 22 });
  ctx.fillStyle = '#8a86c9';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('or press Enter', VIEW.w / 2, p.y + p.h - 16);
  ctx.restore();
}

// --- Main entry -----------------------------------------------------------

export function drawGame(ctx, game, ui, layout, now, canvasW, canvasH) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#14132b';
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.setTransform(layout.scale, 0, 0, layout.scale, layout.ox, layout.oy);
  drawBackground(ctx);
  drawLeftPanel(ctx, game, layout);
  drawRightPanel(ctx, game, layout);
  drawTray(ctx, game, layout);
  drawBoard(ctx, game, layout, now);
  // Bottom controls.
  const canSubmit = game.status === 'playing' && game.selected.length >= 3;
  drawButton(ctx, layout.buttons.left, '◀', { fill: '#2c2a55', text: '#fff6e5', fontSize: 22 });
  drawButton(ctx, layout.buttons.submit, 'SUBMIT ✓', { fill: '#2ec4b6', text: '#062a26', fontSize: 20, disabled: !canSubmit });
  drawButton(ctx, layout.buttons.right, '▶', { fill: '#2c2a55', text: '#fff6e5', fontSize: 22 });
  // Top-right icon buttons.
  drawButton(ctx, layout.buttons.howto, '?', { fill: '#2c2a55', text: '#fff6e5', fontSize: 20 });
  drawButton(ctx, layout.buttons.mute, ui.muted ? '✕' : '♪', { fill: '#2c2a55', text: ui.muted ? '#ff5a5f' : '#fff6e5', fontSize: 20 });
  if (ui.screen === 'title') drawTitle(ctx, game, ui, layout);
  else if (ui.screen === 'over') drawGameOver(ctx, game, layout);
  if (ui.howtoOpen) drawHowto(ctx, layout);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
