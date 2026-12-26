// What the game believes about how well each letter is known, which letters
// are being practised, and which letter to ask next. Saved in localStorage.
//
// The model, per letter: the chance of getting it right first time is unknown,
// and the belief about it is a Beta distribution (the standard Bayesian choice
// for a yes/no outcome). Each first answer updates it. Old answers slowly fade
// (they are multiplied by FORGET on every new answer), so the belief follows
// how the child is doing lately rather than their whole history.

import { LETTER_NAMES, WORDS } from './words.js';

const STORAGE_KEY = 'mario-games.letras.v1';

export const ALPHABET = Object.keys(LETTER_NAMES);
const INITIAL = ['E', 'A', 'M', 'S', 'O'];
// Order in which new letters are brought in once the current ones are learned:
// vowels first, then consonants, each group from most to least frequent in
// written Spanish. Every letter is listed, so the order still holds whichever
// letters have been switched on or off by hand.
const INTRO_ORDER = [
  'E', 'A', 'O', 'I', 'U',
  'S', 'R', 'N', 'D', 'L', 'C', 'T', 'M', 'P', 'B', 'G', 'V', 'Y', 'Q', 'H', 'F', 'Z', 'J', 'Ñ', 'X', 'W', 'K',
];

// A letter becomes "learned" when it reaches this level: 3 right answers in a row for
// a letter never missed, 7 after a single early mistake...
export const LEARNED = 0.85;
const RELAPSE = 0.6; // ...and stays learned unless it falls below this one. Without the
// gap, one slip on any letter would keep blocking new letters once many are in play.
const FORGET = 0.85; // weight kept by past answers each time a new one arrives
const PRIOR = 0.5; // Beta(0.5, 0.5): "we know nothing yet"
const RANDOM_PICK = 0.2; // share of questions chosen purely at random
const RECENCY_PENALTY = [0.3, 0.15]; // for the letter asked 2 and 3 questions ago
// Each letter starts with a single example word. Another one is added every
// time the letter is answered right first time this many times in a row.
const UNLOCK_STREAK = 3;

const exampleCount = (letter) => WORDS.filter((w) => w.letter === letter).length;

function freshLetter(letter) {
  return { right: 0, wrong: 0, tries: 0, streak: 0, examples: 1, learned: false, introduced: false, inScope: INITIAL.includes(letter), manualOff: false };
}

function freshState() {
  return { letters: Object.fromEntries(ALPHABET.map((l) => [l, freshLetter(l)])) };
}

// These three come before load(), which runs as soon as the file is read and needs them.
const alpha = (s) => PRIOR + s.right;
const beta = (s) => PRIOR + s.wrong;
const level = (s) => alpha(s) / (alpha(s) + beta(s));

function load() {
  const state = freshState();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    for (const letter of ALPHABET) {
      const s = saved?.letters?.[letter];
      if (!s) continue;
      const target = state.letters[letter];
      for (const field of ['right', 'wrong', 'tries', 'streak']) {
        if (Number.isFinite(s[field]) && s[field] >= 0) target[field] = s[field];
      }
      if (Number.isInteger(s.examples) && s.examples >= 1) target.examples = Math.min(s.examples, exampleCount(letter));
      target.inScope = Boolean(s.inScope);
      // also counts letters that got there under an earlier, stricter LEARNED
      target.learned = Boolean(s.learned) || level(target) >= LEARNED;
      target.manualOff = Boolean(s.manualOff);
      // progress saved before this was noted down: a letter already asked is not new
      target.introduced = Boolean(s.introduced ?? target.tries > 0);
    }
  } catch {
    // unreadable or blocked storage: start fresh
  }
  if (!ALPHABET.some((l) => state.letters[l].inScope)) INITIAL.forEach((l) => (state.letters[l].inScope = true));
  return state;
}

let state = load();

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked: keep playing without saving
  }
}

// --- reading the state ---

export function info(letter) {
  const s = state.letters[letter];
  return {
    letter,
    inScope: s.inScope,
    tries: s.tries,
    learned: s.learned,
    // best estimate of the chance of a right first answer (mean of the belief)
    level: level(s),
  };
}

// How many of the letter's example words are in use so far (the first ones in words.js).
export function examplesFor(letter) {
  return state.letters[letter].examples;
}

export function scope() {
  return ALPHABET.filter((l) => state.letters[l].inScope);
}

// --- changing the state ---

// Call with the first key pressed for a question: right or wrong.
export function record(letter, correct) {
  const s = state.letters[letter];
  s.right = s.right * FORGET + (correct ? 1 : 0);
  s.wrong = s.wrong * FORGET + (correct ? 0 : 1);
  s.tries += 1;
  s.streak = correct ? s.streak + 1 : 0;
  if (s.streak >= UNLOCK_STREAK && s.examples < exampleCount(letter)) {
    s.examples += 1;
    s.streak = 0; // the new example has to be consolidated too before the next one
  }
  if (level(s) >= LEARNED) s.learned = true;
  else if (level(s) < RELAPSE) s.learned = false;
  save();
}

// From the settings menu. Refuses to switch off the last letter.
export function setInScope(letter, on) {
  if (!on && scope().length <= 1) return false;
  state.letters[letter].inScope = on;
  state.letters[letter].manualOff = !on; // switched off by hand: don't bring it back automatically
  save();
  return true;
}

// After the "new letter" screen.
export function introduce(letter) {
  state.letters[letter].inScope = true;
  state.letters[letter].introduced = true;
  save();
}

export function reset() {
  state = freshState();
  save();
}

// --- choosing ---

// Has this letter never been presented yet? True at first for every letter, also the
// starting ones and those switched on by hand.
export function isNew(letter) {
  return !state.letters[letter].introduced;
}

// The next letter to bring in, or null if the current ones are not all
// learned yet (or there is nothing left to introduce).
export function nextIntroduction() {
  if (!scope().every((l) => state.letters[l].learned)) return null;
  const waiting = (l) => !state.letters[l].inScope && !state.letters[l].manualOff;
  return INTRO_ORDER.find(waiting) ?? null;
}

// Random number from a normal distribution (Box-Muller).
function randomNormal() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

// Random number from a Gamma(shape, 1) distribution (Marsaglia-Tsang).
function randomGamma(shape) {
  if (shape < 1) return randomGamma(shape + 1) * Math.pow(1 - Math.random(), 1 / shape);
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const x = randomNormal();
    const v = (1 + c * x) ** 3;
    if (v <= 0) continue;
    if (Math.log(1 - Math.random()) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}

function randomBeta(a, b) {
  const x = randomGamma(a);
  return x / (x + randomGamma(b));
}

// Picks the letter for the next question. `recent` lists the letters already
// asked, newest first. Three things are mixed:
//  - not too soon: never the letter just asked; the two before it are penalised
//  - reduce uncertainty: for each letter, draw one plausible level from its
//    belief and take the lowest (Thompson sampling). Weak letters draw low,
//    and so do letters we know little about, so both get asked more
//  - random: some questions are simply picked at random
export function chooseLetter(recent) {
  const all = scope();
  const candidates = all.length > 1 ? all.filter((l) => l !== recent[0]) : all;
  if (Math.random() < RANDOM_PICK) return candidates[Math.floor(Math.random() * candidates.length)];

  let best = null;
  let bestScore = Infinity;
  for (const letter of candidates) {
    const s = state.letters[letter];
    let score = randomBeta(alpha(s), beta(s));
    RECENCY_PENALTY.forEach((penalty, i) => {
      if (recent[i + 1] === letter) score += penalty;
    });
    if (score < bestScore) {
      bestScore = score;
      best = letter;
    }
  }
  return best;
}
