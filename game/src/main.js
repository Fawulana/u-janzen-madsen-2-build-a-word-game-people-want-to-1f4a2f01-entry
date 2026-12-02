// SPELLFALL's main loop: boot, the four screens (title, play, win, game over),
// the falling-letter timer, and the ?shot= scenes the screenshots are taken from.
// ?seed=N fixes the rain. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, DROP, WIN_SCORE, WIN_WORDS, FIELD } from './config.js';
import { createBoard, dropLetter, clickTile, clearSelection, submitSelection, isToppedOut, findWordPath } from './board.js';
import { ACTION_CLEAR, ACTION_CONFIRM, ACTION_HINT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, tileAtPoint } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

/** Mulberry32: a small deterministic RNG, seeded per game so shots repeat. */
export function createRandom(seedValue) {
  let a = seedValue >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const board = createBoard();
const renderer = createRenderer(canvas);
const sound = createSound();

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
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

const state = { board, best: readBest(), nextDropMs: DROP.startMs };

function runShot(name) {
  const scene = stageShot(name, state, rng);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let dropMs = DROP.startMs;
  let dropTimer = dropMs;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createBoard();
    board.grid = fresh.grid;
    board.selection = [];
    board.score = 0;
    board.wordsCleared = 0;
    board.quakes = 0;
    board.found = [];
    board.message = 'Spell your first word — click touching tiles, then ENTER.';
    board.messageKind = '';
    board.drops = 0;
    // Seed the board so the first seconds are playable, not an empty grid.
    for (let i = 0; i < 10; i += 1) dropLetter(board, rng);
    dropMs = DROP.startMs;
    dropTimer = dropMs;
    screen = SCREEN_PLAY;
    announce('Playing. Letters are falling — spell words to clear them.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (board.score > state.best) {
      state.best = board.score;
      saveBest(state.best);
    }
    if (won) sound.win();
    announce(won ? `You win! Score ${board.score}.` : `Game over. Score ${board.score}. Best ${state.best}.`);
  }

  function rainOne() {
    const placed = dropLetter(board, rng);
    if (placed) sound.drop();
    if (isToppedOut(board)) endGame(false);
  }

  function handleClick() {
    const point = input.takeClick();
    if (!point) return;
    const scale = canvas.width / FIELD.width;
    const cell = tileAtPoint(point.x / scale, point.y / scale);
    if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (cell && clickTile(board, cell.row, cell.col)) sound.pick();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_OVER) {
        startGame();
      } else if (board.selection.length > 0) {
        const result = submitSelection(board);
        if (result) {
          if (result.quake) sound.quake();
          else sound.good();
          dropMs = Math.max(DROP.minMs, DROP.startMs - board.wordsCleared * DROP.stepMs);
          if (board.score >= WIN_SCORE || board.wordsCleared >= WIN_WORDS) endGame(true);
        } else {
          sound.bad();
        }
      }
    }
    if (actions & ACTION_CLEAR && screen === SCREEN_PLAY) clearSelection(board);
    if (actions & ACTION_HINT && screen === SCREEN_PLAY) {
      const found = findWordPath(board);
      if (found) {
        board.selection = found.path;
        board.message = `Hint: "${found.word}" is on the board — press ENTER to clear it.`;
        board.messageKind = 'good';
      } else {
        board.message = 'No word on the board yet — wait for more letters to rain down.';
        board.messageKind = 'bad';
      }
    }
  }

  function frame(now) {
    const elapsed = Math.min(250, now - last);
    last = now;
    handleClick();
    handleActions();
    if (screen === SCREEN_PLAY) {
      dropTimer -= elapsed;
      state.nextDropMs = Math.max(0, dropTimer);
      if (dropTimer <= 0) {
        rainOne();
        dropTimer = dropMs;
        state.nextDropMs = dropMs;
      }
    }
    renderer.draw(state, screen);
    requestAnimationFrame(frame);
  }

  // Seed the board with a few letters so the first seconds are playable.
  for (let i = 0; i < 10; i += 1) dropLetter(board, rng);
  board.message = 'Letters are falling — click touching tiles to spell a word.';
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
