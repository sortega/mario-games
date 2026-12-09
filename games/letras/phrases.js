// Everything the voice can say. Shared by the game and by the script that
// records the clips (scripts/generate-voices.mjs), so the two cannot drift apart.

import { WORDS, LETTER_NAMES } from './words.js';

export const WELL_DONE = '¡Muy bien!';
export const NEW_LETTER = '¡Letra nueva!';

// "Pulsa la eme de Manzana"
export function questionFor({ letter, word }) {
  return `Pulsa la ${LETTER_NAMES[letter]} de ${word}`;
}

export function allPhrases() {
  return [WELL_DONE, NEW_LETTER, ...WORDS.map(questionFor)];
}
