// Lights up keys on a ZSA Voyager keyboard, straight from the browser (WebHID).
//
// The keyboard's own firmware accepts short USB messages: a command number followed by
// its values. ZSA documents them in https://github.com/zsa/qmk_modules (oryx/oryx.h).
// Only Chrome and Edge can send them, and only after someone has picked the keyboard in
// the browser's permission box. Without all that, every function here just does nothing.

const VOYAGER = { vendorId: 0x3297, productId: 0x1977, usagePage: 0xff60, usage: 0x61 };
const MESSAGE_SIZE = 32;

// Commands we send
const PAIR = 1; // from then on the keyboard also tells us which key is pressed
const RGB_CONTROL = 5; // 0 = give the lights back to the keyboard
const SET_LED = 6; // led, red, green, blue
const SET_ALL_LEDS = 9; // red, green, blue
// Message we receive
const KEY_DOWN = 6; // column, row

const OFF = [0, 0, 0];
const HINT_BRIGHT = [0, 70, 255];
const HINT_DIM = [0, 10, 40];
const HINT_GLOW = [0, 6, 24]; // the keys around it: steady and faint, so the blinking one stands out
const BLINK_MS = 500;
export const GREEN = [0, 255, 0];
export const RED = [255, 0, 0];

// The keyboard's lights are numbered row by row: first the left half (0-25), then the
// right half (26-51). This is where the letters are in a normal QWERTY layout. There is
// no Ñ because where it goes (if anywhere) is different on each keyboard.
const QWERTY_LEDS = {};
for (const [letters, firstLed] of [
  ['QWERT', 7],
  ['ASDFG', 13],
  ['ZXCVB', 19],
  ['YUIOP', 32],
  ['HJKL', 38],
  ['NM', 44],
]) {
  [...letters].forEach((letter, i) => (QWERTY_LEDS[letter] = firstLed + i));
}

// The keyboard names a pressed key by its place in the wiring, "row,column".
// This turns that into the number of the light under it.
const LED_AT = {};
[
  '0,1 0,2 0,3 0,4 0,5 0,6', // left half, top to bottom
  '1,1 1,2 1,3 1,4 1,5 1,6',
  '2,1 2,2 2,3 2,4 2,5 2,6',
  '3,1 3,2 3,3 3,4 3,5 4,4',
  '5,0 5,1',
  '6,0 6,1 6,2 6,3 6,4 6,5', // right half, top to bottom
  '7,0 7,1 7,2 7,3 7,4 7,5',
  '8,0 8,1 8,2 8,3 8,4 8,5',
  '10,2 9,1 9,2 9,3 9,4 9,5',
  '11,5 11,6',
]
  .join(' ')
  .split(' ')
  .forEach((place, led) => (LED_AT[place] = led));

// The keys touching this one, diagonals included. Each half is 4 rows of 6 keys, numbered
// row by row; the thumb keys and the other half are too far away to count.
function neighboursOf(led) {
  const half = led < 26 ? 0 : 26; // first light of this half
  const place = led - half;
  if (place >= 24) return []; // a thumb key
  const row = Math.floor(place / 6);
  const column = place % 6;
  const found = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(3, row + 1); r++) {
    for (let c = Math.max(0, column - 1); c <= Math.min(5, column + 1); c++) {
      if (r !== row || c !== column) found.push(half + r * 6 + c);
    }
  }
  return found;
}

// --- Learning the layout ---------------------------------------------------------------
// People rearrange the letters on these keyboards, so we learn where they really are:
// when a letter is typed and only one key went down around that moment, that is its key.
// It has to happen twice in a row to count, because small hands press many keys at once.

const STORAGE_KEY = 'letras-voyager';
const BEFORE_MS = 400; // some keys only send their letter when released, so look this far back
const AFTER_MS = 60; // the two messages can arrive in either order
const TIMES_TO_LEARN = 2;

let learned = {}; // letter -> led
try {
  learned = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
} catch {
  // no storage, or damaged: start again from QWERTY
}
const sightings = {}; // letter -> { led, times }
let presses = []; // recent keys down: { led, time }

function ledFor(letter) {
  if (letter in learned) return learned[letter];
  const led = QWERTY_LEDS[letter];
  // Another letter turned out to live there: better no light than a wrong one.
  return Object.values(learned).includes(led) ? undefined : led;
}

function learn(letter, led) {
  const times = sightings[letter]?.led === led ? sightings[letter].times + 1 : 1;
  sightings[letter] = { led, times };
  if (times < TIMES_TO_LEARN || learned[letter] === led) return;
  // a key holds one letter: whatever we thought was there has moved
  for (const other of Object.keys(learned)) if (learned[other] === led) delete learned[other];
  learned[letter] = led;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(learned));
  } catch {
    // not saved: it will be learned again next time
  }
  draw();
}

function onLetterTyped(letter) {
  const time = performance.now();
  setTimeout(() => {
    const near = presses.filter((p) => p.time > time - BEFORE_MS && p.time < time + AFTER_MS);
    if (near.length === 1) learn(letter, near[0].led);
  }, AFTER_MS);
}

function onMessage({ data }) {
  if (data.getUint8(0) !== KEY_DOWN || !document.hasFocus()) return;
  const led = LED_AT[`${data.getUint8(2)},${data.getUint8(1)}`];
  const time = performance.now();
  presses = presses.filter((p) => p.time > time - 1000);
  if (led !== undefined) presses.push({ led, time });
}

// --- Lights ----------------------------------------------------------------------------

let keyboard = null; // the open keyboard, or null
let sending = Promise.resolve(); // messages go one after another
let inControl = false; // we are deciding the lights, not the keyboard
let background = OFF; // colour of the whole keyboard, as last sent
let lit = new Map(); // led -> colour of the keys that differ from it, as last sent
let hintLetter = '';
let bright = true; // the hint blinks between bright and dim
let flashed = null; // colour the whole keyboard is flashing in, or null
let flashTimer = null;
let onStatusChange = () => {};

function send(...bytes) {
  const target = keyboard;
  if (!target) return;
  const message = new Uint8Array(MESSAGE_SIZE);
  message.set(bytes);
  sending = sending
    .then(() => target.sendReport(0, message))
    .catch((error) => console.warn('Voyager: message not sent', error));
}

// Sends whatever has changed since the last time.
function draw() {
  // Only while the game is in front: elsewhere the keyboard keeps its usual lights.
  if (!keyboard || !document.hasFocus() || document.hidden) return;
  const wanted = new Map();
  const led = hintLetter && !flashed ? ledFor(hintLetter) : undefined; // a flash covers the hint
  if (led !== undefined) {
    for (const near of neighboursOf(led)) wanted.set(near, HINT_GLOW);
    wanted.set(led, bright ? HINT_BRIGHT : HINT_DIM);
  }

  // Dark except for flashes, so that the one key of the hint stands out.
  const wantedBackground = flashed ?? OFF;
  if (!inControl || background !== wantedBackground) {
    send(SET_ALL_LEDS, ...wantedBackground);
    background = wantedBackground;
    lit = new Map();
    inControl = true;
  }
  for (const led of lit.keys()) if (!wanted.has(led)) send(SET_LED, led, ...OFF);
  for (const [led, color] of wanted) if (lit.get(led) !== color) send(SET_LED, led, ...color);
  lit = wanted;
}

function giveLightsBack() {
  if (inControl) send(RGB_CONTROL, 0);
  inControl = false;
}

// Blinks a letter's key, with a faint glow around it, until called again. An empty letter turns it off.
export function hint(letter) {
  hintLetter = letter;
  bright = true;
  draw();
}

// Lights the whole keyboard in one colour for a moment.
export function flash(color, ms) {
  clearTimeout(flashTimer);
  flashed = color;
  draw();
  flashTimer = setTimeout(() => {
    flashed = null;
    draw();
  }, ms);
}

// --- Connection ------------------------------------------------------------------------

export const isSupported = () => 'hid' in navigator;
export const isConnected = () => keyboard !== null;

// The keyboard shows up as several devices; only one of them takes these messages.
const isVoyager = (device) =>
  device.vendorId === VOYAGER.vendorId &&
  device.productId === VOYAGER.productId &&
  device.collections.some((c) => c.usagePage === VOYAGER.usagePage && c.usage === VOYAGER.usage);

async function use(device) {
  if (keyboard) return;
  if (!device.opened) await device.open();
  keyboard = device;
  inControl = false;
  device.addEventListener('inputreport', onMessage);
  send(PAIR);
  draw();
  onStatusChange();
}

function lost(device) {
  if (device !== keyboard) return;
  device.removeEventListener('inputreport', onMessage);
  keyboard = null;
  inControl = false;
  onStatusChange();
}

// Asks for permission. Browsers only allow this right after a click.
export async function connect() {
  const devices = await navigator.hid.requestDevice({ filters: [VOYAGER] });
  const device = devices.find(isVoyager);
  if (device) await use(device); // none = the box was closed without choosing
}

// Gives the lights back and forgets the permission, so it stays off next time.
export async function disconnect() {
  const device = keyboard;
  if (!device) return;
  giveLightsBack();
  await sending;
  lost(device);
  await device.close();
  await device.forget?.();
}

// `letterFromKey` turns a keydown event into a letter or null; `onChange` is called when
// the keyboard is connected or disconnected.
export function initVoyager({ letterFromKey, onChange }) {
  if (!isSupported()) return;
  onStatusChange = onChange;

  const reuse = (device) =>
    isVoyager(device) && use(device).catch((error) => console.warn('Voyager: could not open it', error));
  navigator.hid.addEventListener('connect', ({ device }) => reuse(device));
  navigator.hid.addEventListener('disconnect', ({ device }) => lost(device));
  // already allowed on an earlier visit: no need to ask again
  navigator.hid.getDevices().then((devices) => devices.forEach(reuse));

  window.addEventListener('keydown', (event) => {
    const letter = keyboard && !event.repeat ? letterFromKey(event) : null;
    if (letter) onLetterTyped(letter);
  });
  window.addEventListener('focus', draw);
  window.addEventListener('blur', giveLightsBack);
  window.addEventListener('pagehide', giveLightsBack);
  document.addEventListener('visibilitychange', () => (document.hidden ? giveLightsBack() : draw()));

  setInterval(() => {
    if (!hintLetter) return;
    bright = !bright;
    draw();
  }, BLINK_MS);
}
