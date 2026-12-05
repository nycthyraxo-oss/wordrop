// input.js — keyboard and pointer controls. Pointer hit-testing uses the
// layout rectangles render.js computes, so buttons and board cells line up
// exactly with what is drawn. No game rules live here; it calls board.js
// and the shell actions main.js wires up.
import { selectCell, clearSelection, isSelected, cellAt } from './board.js';

export function attachKeyboard(actions) {
  function onKeyDown(e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') {
      e.preventDefault();
    }
    if (e.repeat) {
      // Holding an arrow still steers; holding Enter must not double-submit.
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowDown') return;
    }
    actions.unlockAudio();
    switch (e.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        actions.move(-1);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        actions.move(1);
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        actions.softDrop(true);
        break;
      case 'Enter':
      case ' ':
        actions.confirm();
        break;
      case 'Backspace':
      case 'Escape':
        actions.clearOrClose();
        break;
      case 'h':
      case 'H':
        actions.toggleHowto();
        break;
      case 'm':
      case 'M':
        actions.toggleMute();
        break;
      case 'r':
      case 'R':
        actions.restart();
        break;
      default:
        break;
    }
  }
  function onKeyUp(e) {
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') actions.softDrop(false);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
}

function inside(rect, x, y) {
  return rect && x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

// vx, vy are view coordinates (1280x800 space). Returns true when handled.
export function handlePointer(game, ui, layout, actions, vx, vy) {
  actions.unlockAudio();
  if (inside(layout.buttons.mute, vx, vy)) {
    actions.toggleMute();
    return true;
  }
  if (inside(layout.buttons.howto, vx, vy)) {
    actions.toggleHowto();
    return true;
  }
  if (ui.howtoOpen) {
    if (inside(layout.buttons.closeHowto, vx, vy)) {
      actions.toggleHowto();
      return true;
    }
    // Clicking outside the panel closes it.
    if (!inside(layout.howtoPanel, vx, vy)) actions.toggleHowto();
    return true;
  }
  if (ui.screen === 'title') {
    if (inside(layout.buttons.start, vx, vy)) {
      actions.start();
      return true;
    }
    return false;
  }
  if (ui.screen === 'over') {
    if (inside(layout.buttons.again, vx, vy)) {
      actions.restart();
      return true;
    }
    return false;
  }
  // Playing.
  if (inside(layout.buttons.left, vx, vy)) {
    actions.move(-1);
    return true;
  }
  if (inside(layout.buttons.right, vx, vy)) {
    actions.move(1);
    return true;
  }
  if (inside(layout.buttons.submit, vx, vy)) {
    actions.submit();
    return true;
  }
  const b = layout.board;
  if (vx >= b.x && vx < b.x + b.w && vy >= b.y - 84 && vy < b.y + b.h) {
    const col = Math.floor((vx - b.x) / b.pitch);
    const row = Math.floor((vy - b.y) / b.pitch);
    if (col < 0 || col >= 7) return false;
    if (row < 0) {
      // Clicked the rain zone above the board: steer the falling tile here.
      if (game.falling) {
        game.falling.col = col;
        actions.moved();
      }
      return true;
    }
    const cell = cellAt(game, col, row);
    if (cell) {
      const wasSelected = isSelected(game, col, row);
      if (selectCell(game, col, row)) {
        actions.picked(wasSelected ? 'deselect' : 'select');
      }
    } else if (game.falling) {
      // Empty cell: steer the falling tile into this column.
      game.falling.col = col;
      actions.moved();
    }
    return true;
  }
  return false;
}

export function clearIfPlaying(game) {
  clearSelection(game);
}
