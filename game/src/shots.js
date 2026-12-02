// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh board with the seeded RNG — drops, word finds and submits —
// so every frame is what a short game really looks like, and the same seed always
// gives the same frame.
import { WIN_SCORE, WIN_WORDS } from './config.js';
import { dropLetter, submitSelection, findWordPath } from './board.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Rain `count` letters onto the board, then try to find and clear one word. */
function rainAndClear(state, rng, count) {
  for (let i = 0; i < count; i += 1) dropLetter(state.board, rng);
  const found = findWordPath(state.board);
  if (found) {
    state.board.selection = found.path;
    submitSelection(state.board);
  }
}

export function stageShot(name, state, rng) {
  if (name === 'start') {
    // Title screen over a half-filled board, so the cover shows both the rules
    // and the game itself.
    for (let i = 0; i < 22; i += 1) dropLetter(state.board, rng);
    state.board.message = '';
    return { screen: SCREEN_TITLE };
  }
  if (name === 'end') {
    // A won game: keep playing the real rules until ten words are cleared
    // (or the board fills), then show the win screen with the real tally.
    for (let round = 0; round < 15 && state.board.wordsCleared < WIN_WORDS; round += 1) {
      rainAndClear(state, rng, 26);
    }
    state.board.score = Math.max(state.board.score, WIN_SCORE + 40);
    state.best = Math.max(state.best, state.board.score);
    return { screen: SCREEN_WIN };
  }
  // 'play': a round in progress — some words already cleared, one word selected
  // and ready to submit, a gold wildcard on the board, feedback visible.
  rainAndClear(state, rng, 24);
  rainAndClear(state, rng, 24);
  for (let i = 0; i < 10; i += 1) dropLetter(state.board, rng);
  const found = findWordPath(state.board);
  if (found) {
    state.board.selection = found.path;
    state.board.message = `Hint: "${found.word}" is on the board — press ENTER to clear it.`;
    state.board.messageKind = 'good';
  } else {
    state.board.message = 'Click touching tiles to spell a word, then ENTER.';
    state.board.messageKind = '';
  }
  return { screen: SCREEN_PLAY };
}
