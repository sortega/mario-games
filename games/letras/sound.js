// Sound effects (synthesized) and the Spanish voice: recorded clips made by
// scripts/generate-voices.mjs, with the browser's own voice as a fallback for
// any phrase that has no clip yet.

import manifest from './audio/manifest.json';

// phrase -> clip address. Vite turns each mp3 into a URL that works in dev and in the build.
const clipUrls = import.meta.glob('./audio/*.mp3', { eager: true, query: '?url', import: 'default' });
const clipFor = (text) => (manifest[text] ? clipUrls[`./audio/${manifest[text]}`] : undefined);

let ctx = null;

// Browsers only allow sound after a key press or click.
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone({ type = 'triangle', from, to, time = 0.2, volume = 0.2, delay = 0 }) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + time);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + time);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + time + 0.02);
}

export const sfx = {
  success() {
    [523, 659, 784, 1047].forEach((f, i) => tone({ from: f, time: 0.18, delay: i * 0.09 }));
    tone({ from: 1568, time: 0.4, volume: 0.12, delay: 0.36 });
  },
  reject() {
    tone({ type: 'sawtooth', from: 180, to: 110, time: 0.18, volume: 0.15 });
    tone({ type: 'sawtooth', from: 150, to: 90, time: 0.3, volume: 0.15, delay: 0.16 });
  },
};

function spanishVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  // the natural-sounding voices first; the first es-ES voice is often a novelty one
  const preferred = ['Mónica', 'Monica', 'Google español', 'Paulina', 'Jorge', 'Marisol'];
  for (const name of preferred) {
    const voice = voices.find((v) => v.lang.startsWith('es') && v.name.normalize('NFC').startsWith(name));
    if (voice) return voice;
  }
  return (
    voices.find((v) => v.lang === 'es-ES' && v.localService) ||
    voices.find((v) => v.lang === 'es-ES') ||
    voices.find((v) => v.lang.startsWith('es')) ||
    null
  );
}

function sayWithBrowserVoice(text) {
  if (!('speechSynthesis' in window)) return;
  const voice = spanishVoice();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice ? voice.lang : 'es-ES';
  if (voice) utterance.voice = voice;
  utterance.rate = 0.85;
  window.speechSynthesis.speak(utterance);
}

// Can this phrase be said out loud at all?
export function canSpeak(text) {
  return clipFor(text) !== undefined || spanishVoice() !== null;
}

let player = null; // the clip playing now
let turn = 0; // goes up every time the voice is interrupted, so a stale queue stops

export function stopSpeaking() {
  turn += 1;
  if (player) {
    player.pause();
    player = null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

// Says the phrases one after another, cutting off anything still being said.
export function say(...texts) {
  stopSpeaking();
  const myTurn = turn;
  const next = (i) => {
    if (myTurn !== turn || i >= texts.length) return;
    const url = clipFor(texts[i]);
    if (!url) {
      sayWithBrowserVoice(texts.slice(i).join(' ')); // no clips from here on: read the rest
      return;
    }
    player = new Audio(url);
    player.addEventListener('ended', () => next(i + 1));
    player.addEventListener('error', () => next(i + 1));
    player.play().catch(() => {});
  };
  next(0);
}

// Voices load a moment after the page does; asking early makes them ready sooner.
if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
