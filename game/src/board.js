// SPELLFALL's board: the falling-letter stack, the selection path, word clearing,
// the gold-wildcard twist and the WORDQUAKE. Pure state — no drawing, no input.
import { COLS, ROWS, MIN_WORD, MAX_WORD, SCORE } from './config.js';
import { WORD_SET, isValidWord, randomLetter } from './words.js';

/** A tile: one letter, plus whether it is a gold wildcard left by a cleared word. */
export function makeTile(letter, gold = false) {
  return { letter, gold };
}

export function createBoard() {
  return {
    grid: Array.from({ length: ROWS }, () => Array(COLS).fill(null)),
    selection: [], // [{row, col}] in the order the player picked them
    score: 0,
    wordsCleared: 0,
    quakes: 0,
    found: [], // words cleared, most recent last
    message: '',
    messageKind: '', // '' | 'good' | 'bad' | 'quake'
    drops: 0,
  };
}

export function tileAt(board, row, col) {
  if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return null;
  return board.grid[row][col];
}

/** The lowest empty row in a column, or -1 when the column is full. */
export function lowestEmptyRow(board, col) {
  for (let row = ROWS - 1; row >= 0; row -= 1) {
    if (!board.grid[row][col]) return row;
  }
  return -1;
}

/**
 * Rain one letter into a random column that still has room. Returns the placed
 * tile, or null when every column is full — the stack has topped out.
 */
export function dropLetter(board, rng) {
  const open = [];
  for (let col = 0; col < COLS; col += 1) {
    if (lowestEmptyRow(board, col) !== -1) open.push(col);
  }
  if (open.length === 0) return null;
  const col = open[Math.floor(rng() * open.length)];
  const row = lowestEmptyRow(board, col);
  const tile = makeTile(randomLetter(rng));
  board.grid[row][col] = tile;
  board.drops += 1;
  return { row, col, letter: tile.letter };
}

/** Two cells touch when they are neighbours, diagonals included. */
export function cellsAdjacent(a, b) {
  return Math.abs(a.row - b.row) <= 1 && Math.abs(a.col - b.col) <= 1 && !(a.row === b.row && a.col === b.col);
}

export function inSelection(board, row, col) {
  return board.selection.some((cell) => cell.row === row && cell.col === col);
}

/**
 * Click a tile: extend the path when it touches the last picked tile, tap the last
 * tile again to step back, tap any other picked tile to trim back to it.
 */
export function clickTile(board, row, col) {
  const tile = tileAt(board, row, col);
  if (!tile) return false;
  const picked = board.selection.findIndex((cell) => cell.row === row && cell.col === col);
  if (picked !== -1) {
    board.selection = board.selection.slice(0, picked);
    return true;
  }
  const last = board.selection[board.selection.length - 1];
  if (last && !cellsAdjacent(last, { row, col })) return false;
  if (board.selection.length >= MAX_WORD) return false;
  board.selection.push({ row, col });
  return true;
}

/** The word the current path spells, with a gold tile read as its shown letter. */
export function selectionWord(board) {
  return board.selection.map((cell) => tileAt(board, cell.row, cell.col).letter).join('');
}

/**
 * Try the path as a word. A gold wildcard may stand for any letter, so every
 * substitution is tried; the first real word found wins and is returned.
 */
export function resolveSelectionWord(board) {
  const cells = board.selection.map((cell) => tileAt(board, cell.row, cell.col));
  if (cells.some((tile) => !tile)) return null;
  const letters = cells.map((tile) => tile.letter);
  const goldAt = cells.findIndex((tile) => tile.gold);
  if (goldAt === -1) {
    const word = letters.join('');
    return isValidWord(word) ? word : null;
  }
  for (let code = 65; code <= 90; code += 1) {
    const trial = [...letters];
    trial[goldAt] = String.fromCharCode(code);
    const word = trial.join('');
    if (isValidWord(word)) return word;
  }
  return null;
}

/** Drop every tile above each cleared cell down until the column is packed. */
export function collapseColumns(board) {
  for (let col = 0; col < COLS; col += 1) {
    let write = ROWS - 1;
    for (let row = ROWS - 1; row >= 0; row -= 1) {
      const tile = board.grid[row][col];
      if (tile) {
        board.grid[write][col] = tile;
        if (write !== row) board.grid[row][col] = null;
        write -= 1;
      }
    }
  }
}

/**
 * Clear the selected path. Scoring: length squared x 10, +50 for a 5+ letter word.
 * THE TWIST: the bottom-most cleared cell becomes a GOLD WILDCARD tile showing the
 * word's last letter. Any later word that uses a gold tile triggers a WORDQUAKE:
 * its whole row clears too, for +100.
 */
export function submitSelection(board) {
  if (board.selection.length < MIN_WORD) {
    board.message = 'Too short — words need at least 3 letters.';
    board.messageKind = 'bad';
    return null;
  }
  const word = resolveSelectionWord(board);
  if (!word) {
    board.message = `"${selectionWord(board)}" is not in the word list — try another path.`;
    board.messageKind = 'bad';
    return null;
  }
  const usedGold = board.selection.some((cell) => tileAt(board, cell.row, cell.col).gold);
  const cleared = [...board.selection];
  let points = word.length * word.length * SCORE.perLetterSquared;
  if (word.length >= 5) points += SCORE.longWordBonus;
  let quakeRow = -1;
  if (usedGold) {
    // The gold tile's row is the quake's row.
    const goldCell = board.selection.find((cell) => tileAt(board, cell.row, cell.col).gold);
    quakeRow = goldCell.row;
    points += SCORE.quakeBonus;
    board.quakes += 1;
  }
  for (const cell of cleared) board.grid[cell.row][cell.col] = null;
  if (quakeRow !== -1) {
    for (let col = 0; col < COLS; col += 1) board.grid[quakeRow][col] = null;
  }
  collapseColumns(board);
  // Plant the gold wildcard: the word's last letter, at the lowest cleared cell.
  const anchor = cleared.reduce((low, cell) => (cell.row > low.row ? cell : low), cleared[0]);
  const anchorRow = lowestEmptyRow(board, anchor.col);
  if (anchorRow !== -1) board.grid[anchorRow][anchor.col] = makeTile(word[word.length - 1], true);
  board.score += points;
  board.wordsCleared += 1;
  board.found.push(word);
  board.message = usedGold
    ? `WORDQUAKE! "${word}" +${points} — the gold tile cleared its whole row!`
    : `"${word}" +${points} — its last letter "${word[word.length - 1]}" is now a gold wildcard.`;
  board.messageKind = usedGold ? 'quake' : 'good';
  board.selection = [];
  return { word, points, quake: usedGold };
}

/** The board is topped out when no column has room for another letter. */
export function isToppedOut(board) {
  for (let col = 0; col < COLS; col += 1) {
    if (lowestEmptyRow(board, col) !== -1) return false;
  }
  return true;
}

/** Any tile sitting in the top two rows — the stack is about to top out. */
export function isInDanger(board) {
  for (let col = 0; col < COLS; col += 1) {
    if (board.grid[0][col] || board.grid[1][col]) return true;
  }
  return false;
}

export function clearSelection(board) {
  board.selection = [];
}

/**
 * Find a playable word on the board by depth-first search over adjacent tiles.
 * Used by the Hint button and by the screenshot autopilot.
 */
export function findWordPath(board) {
  const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const path = [];
  let best = null;
  function letters() {
    return path.map((cell) => tileAt(board, cell.row, cell.col).letter).join('');
  }
  function search(row, col) {
    const tile = tileAt(board, row, col);
    if (!tile || visited[row][col]) return;
    visited[row][col] = true;
    path.push({ row, col });
    const word = letters();
    if (word.length >= MIN_WORD && WORD_SET.has(word)) {
      if (!best || word.length > best.word.length) best = { word, path: [...path] };
    }
    if (path.length < MAX_WORD) {
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          search(row + dr, col + dc);
        }
      }
    }
    path.pop();
    visited[row][col] = false;
  }
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) search(row, col);
  }
  return best;
}
