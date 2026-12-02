// SPELLFALL's renderer: every screen is painted on one canvas — title with the
// how-to-play panel, the live board, and the win / game-over screens.
import { FIELD, COLS, ROWS, TILE, GAP, BOARD_X, BOARD_Y, WIN_SCORE, WIN_WORDS, PALETTE, FONT } from './config.js';
import { tileAt, selectionWord, isInDanger } from './board.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const BOARD_W = COLS * (TILE + GAP) + GAP;
const BOARD_H = ROWS * (TILE + GAP) + GAP;
const SIDE_X = BOARD_X + BOARD_W + 28;
const SIDE_W = FIELD.width - SIDE_X - 48;

export function tileRect(row, col) {
  return {
    x: BOARD_X + GAP + col * (TILE + GAP),
    y: BOARD_Y + GAP + row * (TILE + GAP),
    w: TILE,
    h: TILE,
  };
}

export function tileAtPoint(x, y) {
  const col = Math.floor((x - BOARD_X - GAP) / (TILE + GAP));
  const row = Math.floor((y - BOARD_Y - GAP) / (TILE + GAP));
  if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return null;
  const r = tileRect(row, col);
  if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) return null;
  return { row, col };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function text(str, x, y, size, color, align = 'left', bold = false) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? '700' : '400'} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h, fill = PALETTE.panel) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
  }

  function drawTile(row, col, tile, selected, order) {
    const r = tileRect(row, col);
    ctx.fillStyle = tile.gold ? PALETTE.gold : selected ? PALETTE.selected : PALETTE.tile;
    ctx.strokeStyle = tile.gold ? PALETTE.goldEdge : PALETTE.tileEdge;
    ctx.lineWidth = tile.gold || selected ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tile.gold || selected ? '#1a1405' : PALETTE.text;
    ctx.font = `700 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.letter, r.x + r.w / 2, r.y + r.h / 2 + 1);
    if (tile.gold) {
      ctx.font = '700 13px ' + FONT;
      ctx.fillStyle = '#1a1405';
      ctx.fillText('★ WILD', r.x + r.w / 2, r.y + r.h - 9);
    } else if (selected) {
      ctx.font = '700 13px ' + FONT;
      ctx.fillStyle = '#1a1405';
      ctx.fillText(String(order + 1), r.x + r.w - 12, r.y + 16);
    }
  }

  function drawBoard(state) {
    panel(BOARD_X - 8, BOARD_Y - 8, BOARD_W + 16, BOARD_H + 16, PALETTE.board);
    // Selection path first, under the tiles: the line shows in the gaps between
    // tiles and never strikes through a letter.
    if (state.board.selection.length > 1) {
      ctx.strokeStyle = PALETTE.selected;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      state.board.selection.forEach((cell, i) => {
        const r = tileRect(cell.row, cell.col);
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
    }
    const selectedSet = new Map(state.board.selection.map((cell, i) => [`${cell.row},${cell.col}`, i]));
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const tile = tileAt(state.board, row, col);
        if (!tile) continue;
        const order = selectedSet.get(`${row},${col}`);
        drawTile(row, col, tile, order !== undefined, order ?? 0);
      }
    }
    if (isInDanger(state.board)) {
      text('⚠ STACK NEAR THE TOP — CLEAR WORDS FAST!', BOARD_X + BOARD_W / 2, BOARD_Y - 16, 17, PALETTE.danger, 'center', true);
    }
  }

  function drawSidebar(state) {
    const board = state.board;
    panel(SIDE_X, 40, SIDE_W, 96);
    text('SCORE', SIDE_X + 18, 66, 15, PALETTE.muted, 'left', true);
    text(String(board.score), SIDE_X + 18, 104, 40, PALETTE.text, 'left', true);
    text(`GOAL ${WIN_SCORE} pts  •  ${WIN_WORDS} words to win`, SIDE_X + SIDE_W - 18, 66, 15, PALETTE.muted, 'right', true);
    text(`${board.wordsCleared} words  •  ${board.quakes} quakes`, SIDE_X + SIDE_W - 18, 92, 15, PALETTE.accent, 'right', true);

    // Current word under construction.
    panel(SIDE_X, 152, SIDE_W, 84);
    const word = selectionWord(board);
    text('YOUR WORD', SIDE_X + 18, 178, 15, PALETTE.muted, 'left', true);
    text(word === '' ? 'click tiles to spell…' : word, SIDE_X + 18, 216, 34, word === '' ? PALETTE.muted : PALETTE.selected, 'left', true);
    text('ENTER submit   •   ESC clear   •   H hint', SIDE_X + SIDE_W - 18, 178, 13, PALETTE.muted, 'right');

    // Feedback line: every guess gets a readable answer, wrapped to the panel.
    if (board.message) {
      const color = board.messageKind === 'bad' ? PALETTE.danger : board.messageKind === 'quake' ? PALETTE.gold : PALETTE.accent;
      panel(SIDE_X, 252, SIDE_W, 64, board.messageKind === 'bad' ? '#3a1d22' : '#14263a');
      const words = board.message.split(' ');
      const lines = [''];
      for (const word of words) {
        const trial = lines[lines.length - 1] === '' ? word : lines[lines.length - 1] + ' ' + word;
        if (trial.length > 58 && lines[lines.length - 1] !== '') lines.push(word);
        else lines[lines.length - 1] = trial;
      }
      text(lines[0] ?? '', SIDE_X + 18, 278, 16, color, 'left', true);
      text(lines[1] ?? '', SIDE_X + 18, 300, 16, color, 'left', true);
    }

    // Words found so far.
    panel(SIDE_X, 332, SIDE_W, 200);
    text('WORDS YOU FOUND', SIDE_X + 18, 360, 15, PALETTE.muted, 'left', true);
    const found = board.found.slice(-9);
    found.forEach((w, i) => {
      text(w, SIDE_X + 18 + (i % 3) * 130, 392 + Math.floor(i / 3) * 34, 22, PALETTE.text, 'left', true);
    });
    if (board.found.length === 0) text('None yet — spell your first word!', SIDE_X + 18, 392, 16, PALETTE.muted);

    // The twist, always on screen.
    panel(SIDE_X, 548, SIDE_W, 124, '#2a2113');
    text('★ THE TWIST — GOLD WILDCARDS', SIDE_X + 18, 576, 15, PALETTE.gold, 'left', true);
    text('Every word you clear leaves a GOLD tile.', SIDE_X + 18, 602, 15, PALETTE.text);
    text('Gold counts as ANY letter. Spell a word', SIDE_X + 18, 624, 15, PALETTE.text);
    text('with a gold tile and WORDQUAKE clears', SIDE_X + 18, 646, 15, PALETTE.text);
    text('its WHOLE ROW. Chain them to win.', SIDE_X + 18, 668, 15, PALETTE.text);
  }

  function drawTitle(state) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // The live board shows through around the rules panel, so the cover shot
    // carries both the game and its how-to-play at a glance.
    drawBoard(state);
    ctx.fillStyle = 'rgba(20, 26, 46, 0.68)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('SPELLFALL', FIELD.width / 2, 108, 84, PALETTE.selected, 'center', true);
    text('Letters rain. Words clear them. Gold makes them quake.', FIELD.width / 2, 152, 24, PALETTE.text, 'center');
    panel(190, 190, 900, 340);
    text('HOW TO PLAY', 230, 232, 22, PALETTE.accent, 'left', true);
    const lines = [
      '1.  Letters rain from the sky and stack up in 7 columns.',
      '2.  Click touching tiles (even diagonally) to spell a word of 3–6 letters.',
      '3.  Press ENTER to submit. A real word clears its tiles and scores',
      '     length² × 10 points. Longer words score much more.',
      '4.  THE TWIST: every cleared word leaves a GOLD WILDCARD tile —',
      '     it counts as ANY letter. Use one in a word and WORDQUAKE',
      '     clears its entire row for +100 bonus points.',
      '5.  WIN by reaching ' + WIN_SCORE + ' points or clearing ' + WIN_WORDS + ' words.',
      '     LOSE if the stack tops out — clear words to keep it down!',
    ];
    lines.forEach((line, i) => text(line, 230, 268 + i * 30, 20, PALETTE.text));
    text('CONTROLS:  mouse click tiles  •  ENTER submit  •  ESC clear  •  H hint', FIELD.width / 2, 566, 20, PALETTE.muted, 'center', true);
    text('Press SPACE or click to start  •  Best score: ' + state.best, FIELD.width / 2, 604, 20, PALETTE.text, 'center', true);
    text('A complete game: start, play, win or lose — all offline, no install.', FIELD.width / 2, 652, 16, PALETTE.muted, 'center');
  }

  function drawEnd(state, won) {
    drawBoard(state);
    drawSidebar(state);
    ctx.fillStyle = 'rgba(10, 13, 28, 0.82)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(340, 170, 600, 380);
    text(won ? '★ YOU WIN! ★' : 'STACK TOPPED OUT', 640, 260, 52, won ? PALETTE.gold : PALETTE.danger, 'center', true);
    text(won ? `You beat the rain — ${WIN_SCORE} points, words to spare.` : 'The letters piled too high. The rain wins this time.', 640, 306, 20, PALETTE.text, 'center');
    text(`Score ${state.board.score}   •   Words ${state.board.wordsCleared}   •   Quakes ${state.board.quakes}`, 640, 352, 22, PALETTE.text, 'center', true);
    text(`Best words: ${state.board.found.slice(-5).join(', ') || '—'}`, 640, 390, 18, PALETTE.muted, 'center');
    text(`Best score: ${state.best}`, 640, 424, 18, PALETTE.accent, 'center', true);
    text('Press SPACE or click to play again', 640, 492, 20, PALETTE.text, 'center', true);
  }

  function draw(state, screen) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    if (screen === SCREEN_WIN) {
      drawEnd(state, true);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawEnd(state, false);
      return;
    }
    text('SPELLFALL', BOARD_X, 52, 34, PALETTE.selected, 'left', true);
    text('spell words • clear the stack', BOARD_X + 210, 48, 17, PALETTE.muted);
    drawBoard(state);
    drawSidebar(state);
  }

  return { draw, fit };
}
