import * as Phaser from 'phaser';
import { WORDS } from './words.js';
import { WELL_DONE, NEW_LETTER, questionFor } from './phrases.js';
import { ART } from './art.js';
import { sfx, say, stopSpeaking, canSpeak, unlockAudio } from './sound.js';
import * as progress from './progress.js';
import { initSettings, isSettingsOpen, renderVoyager } from './settings.js';
import * as voyager from './voyager.js';
import { addFullscreenButton } from '../shared/fullscreen.js';

const W = 960;
const H = 540;
const CARD = { x: W / 2, y: 205, size: 300 };
const REPEAT_MS = 7000; // say the question again after this long with no key pressed
// The tip (the letter, and where it is on the keyboard) is given away after the
// question has been said this many times, or after this many wrong keys.
const TIP_AFTER_PROMPTS = 3;
const TIP_AFTER_MISSES = 2;
const TIP_DELAY_MS = 2500; // wait after the last prompt starts, so the tip comes once it has been heard
const FONT = 'Arial, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

const GREEN = '#2e9e3f';
const RED = '#d93025';
const BLUE = '#2767c9';

// The little keyboard shown as part of the tip: only the letter keys, laid out like a
// Spanish keyboard. Each row starts a bit further right, as on a real one.
const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'];
const KEY = { w: 44, h: 32, gap: 5, left: 238, top: 372, stagger: [0, 0.25, 0.75] };

// Top-left corner of a letter's key.
function keyPosition(letter) {
  const row = KEY_ROWS.findIndex((keys) => keys.includes(letter));
  const column = KEY_ROWS[row].indexOf(letter);
  return {
    x: KEY.left + (column + KEY.stagger[row]) * (KEY.w + KEY.gap),
    y: KEY.top + row * (KEY.h + KEY.gap),
  };
}

// Turns one character into a letter of the Spanish alphabet (á -> A), or null.
function letterOf(character) {
  let letter = character.toUpperCase();
  if (letter !== 'Ñ') letter = letter.normalize('NFD')[0];
  return /^[A-ZÑ]$/.test(letter) ? letter : null;
}

// Turns a pressed key into a letter of the Spanish alphabet, or null.
// Shift and Caps Lock make no difference. Neither do Ctrl and Option (Alt),
// which small hands often lean on: Option turns the letter into a symbol
// (Option+M is "µ"), so when the key does not say a letter we go by which
// physical key it was.
function letterFromKey(event) {
  if (event.metaKey) return null; // Cmd/Windows key: leave browser shortcuts alone
  const typed = typeof event.key === 'string' && event.key.length === 1 ? letterOf(event.key) : null;
  if (typed) return typed;
  return /^Key[A-Z]$/.test(event.code ?? '') ? event.code[3] : null;
}

class LettersScene extends Phaser.Scene {
  constructor() {
    super('letras');
  }

  create() {
    this.state = 'start'; // 'start' | 'asking' | 'celebrating'
    this.mode = 'ask'; // 'ask' = normal question, 'intro' = presenting a new letter
    this.score = 0;
    this.current = null; // { letter, word, picture }
    this.prompts = 0; // times the current question has been said
    this.misses = 0; // wrong keys for the current question
    this.tipTimer = null;
    this.hinted = false; // the answer is on screen
    this.recorded = false; // this question already counted for the progress
    this.recent = []; // letters asked, newest first
    this.lastPicture = {}; // letter -> last picture used, to vary the examples
    this.examplesSeen = {}; // letter -> how many examples it had last time it came up
    this.picture = null;
    this.repeatTimer = null;
    this.nextTimer = null;

    // background and the white card the picture sits on
    const g = this.add.graphics();
    g.fillStyle(0xffe9b8);
    g.fillRect(0, 0, W, H);
    g.fillStyle(0xffd98a);
    for (let i = 0; i < 14; i++) g.fillCircle((i * 173) % W, (i * 97) % H, 26 + ((i * 7) % 20));
    const left = CARD.x - CARD.size / 2;
    const top = CARD.y - CARD.size / 2;
    g.fillStyle(0xd9a94a);
    g.fillRoundedRect(left + 8, top + 10, CARD.size, CARD.size, 36);
    g.fillStyle(0xffffff);
    g.fillRoundedRect(left, top, CARD.size, CARD.size, 36);

    this.counter = this.add
      .text(W - 28, 20, '', { fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#7a4b00' })
      .setOrigin(1, 0);
    this.updateCounter();

    // the pressed letter with its tick or cross
    this.feedback = this.add
      .text(165, CARD.y + 95, '', { fontFamily: FONT, fontSize: '88px', fontStyle: 'bold', padding: { x: 10, y: 10 } })
      .setOrigin(0.5);
    // small line of text under it (start message, the word once guessed)
    this.caption = this.add
      .text(W / 2, 512, 'Pulsa una tecla para empezar', {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#7a4b00',
      })
      .setOrigin(0.5);

    // the answer shown next to the picture: for new letters, and as a hint
    this.hintBig = this.add
      .text(CARD.x + 270, CARD.y - 30, '', { fontFamily: FONT, fontSize: '170px', fontStyle: 'bold', color: BLUE })
      .setOrigin(0.5);
    this.hintSmall = this.add
      .text(CARD.x + 270, CARD.y + 95, '', { fontFamily: FONT, fontSize: '80px', fontStyle: 'bold', color: BLUE })
      .setOrigin(0.5);
    this.badge = this.add
      .text(CARD.x - 275, CARD.y - 40, '¡Letra\nnueva!', {
        fontFamily: FONT,
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#e8483f',
        align: 'center',
      })
      .setOrigin(0.5)
      .setAngle(-10)
      .setVisible(false);

    // the keyboard, with the key to press lit up. Only shown as a tip.
    const keys = this.add.graphics();
    this.keyboard = this.add.container(0, 0, [keys]).setVisible(false);
    for (const letter of KEY_ROWS.join('')) {
      const { x, y } = keyPosition(letter);
      keys.fillStyle(0xd9a94a);
      keys.fillRoundedRect(x + 2, y + 3, KEY.w, KEY.h, 8);
      keys.fillStyle(0xffffff);
      keys.fillRoundedRect(x, y, KEY.w, KEY.h, 8);
      this.keyboard.add(
        this.add
          .text(x + KEY.w / 2, y + KEY.h / 2, letter, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#7a4b00' })
          .setOrigin(0.5),
      );
    }
    this.keyLight = this.add.graphics().setVisible(false);
    this.keyLight.fillStyle(0x2767c9);
    this.keyLight.fillRoundedRect(-KEY.w / 2 - 3, -KEY.h / 2 - 3, KEY.w + 6, KEY.h + 6, 10);
    this.tweens.add({ targets: this.keyLight, alpha: 0.45, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.keyLabel = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5)
      .setVisible(false);

    this.showPicture('🔤');

    this.input.keyboard.on('keydown', (event) => this.onKey(event));
    this.input.on('pointerdown', () => {
      if (this.state === 'start' && !isSettingsOpen()) this.begin();
    });

    initSettings({
      onOpen: () => this.pause(),
      onClose: () => this.resume(),
    });
    voyager.initVoyager({ letterFromKey, onChange: renderVoyager });

    if (import.meta.env.DEV) window.__letras = this; // handy for poking at the game from the console
  }

  updateCounter() {
    this.counter.setText(`⭐ ${this.score}`);
  }

  showPicture(picture) {
    if (this.picture) this.picture.destroy();
    if (picture.startsWith('art:')) {
      this.picture = this.add.graphics();
      ART[picture.slice(4)](this.picture);
      this.picture.setPosition(CARD.x, CARD.y);
    } else {
      this.picture = this.add
        .text(CARD.x, CARD.y, picture, { fontFamily: FONT, fontSize: '190px', padding: { x: 30, y: 30 } })
        .setOrigin(0.5);
    }
    // shrink anything too wide for the card (e.g. two emoji side by side)
    const scale = picture.startsWith('art:') ? 1 : Math.min(1, (CARD.size - 30) / this.picture.width);
    this.picture.setScale(0);
    this.tweens.add({ targets: this.picture, scale, duration: 300, ease: 'Back.easeOut' });
  }

  // Shows the letter next to the picture and the keyboard with its key lit up
  // (or hides both, with an empty letter).
  showHint(letter) {
    this.hinted = Boolean(letter);
    voyager.hint(letter); // the same key on the real keyboard, if it can light up
    this.hintBig.setText(letter);
    this.hintSmall.setText(letter.toLowerCase());
    for (const part of [this.keyboard, this.keyLight, this.keyLabel]) part.setVisible(this.hinted);
    if (letter) {
      const { x, y } = keyPosition(letter);
      this.keyLight.setPosition(x + KEY.w / 2, y + KEY.h / 2);
      this.keyLabel.setPosition(x + KEY.w / 2, y + KEY.h / 2).setText(letter);
    }
    if (letter) {
      for (const text of [this.hintBig, this.hintSmall]) {
        text.setScale(0);
        this.tweens.add({ targets: text, scale: 1, duration: 300, ease: 'Back.easeOut' });
      }
    }
  }

  // An example for the letter, out of the ones unlocked so far: the newest one
  // if it has just been unlocked, otherwise a random one different from the last.
  exampleFor(letter) {
    const all = WORDS.filter((w) => w.letter === letter).slice(0, progress.examplesFor(letter));
    const isNew = all.length > (this.examplesSeen[letter] ?? all.length);
    this.examplesSeen[letter] = all.length;
    const fresh = all.filter((w) => w.picture !== this.lastPicture[letter]);
    const example = isNew ? all.at(-1) : Phaser.Utils.Array.GetRandom(fresh.length ? fresh : all);
    this.lastPicture[letter] = example.picture;
    return example;
  }

  question() {
    return questionFor(this.current);
  }

  ask({ first = false } = {}) {
    this.prompts += 1;
    if (this.mode === 'ask' && !this.hinted && this.prompts === TIP_AFTER_PROMPTS) {
      this.tipTimer = this.time.delayedCall(TIP_DELAY_MS, () => this.giveAway());
    }
    if (this.mode === 'intro' && first) say(NEW_LETTER, this.question());
    else say(this.question());
    // without a voice, show the question (without giving the letter away)
    if (!canSpeak(this.question()) && this.mode === 'ask') {
      // blank out the letter, wherever it is in the word (Taxi -> Ta_i)
      const { word, letter } = this.current;
      const at = [...word].findIndex((ch) => letterOf(ch) === letter);
      const gapped = [...word].map((ch, i) => (i === at ? '_' : ch)).join('');
      this.caption.setText(at === 0 ? `¿Con qué letra empieza ${gapped}?` : `¿Qué letra falta en ${gapped}?`);
    }
  }

  // (Re)starts the "nobody pressed anything" reminder.
  scheduleRepeat(firstDelay = REPEAT_MS) {
    if (this.repeatTimer) this.repeatTimer.remove();
    this.repeatTimer = this.time.addEvent({
      delay: firstDelay,
      callback: () => {
        if (this.state !== 'asking') return;
        this.ask();
        this.scheduleRepeat();
      },
    });
  }

  // Shows which letter it is. Needing this counts as not knowing the letter.
  giveAway() {
    this.tipTimer?.remove();
    if (this.state !== 'asking' || this.hinted) return;
    this.showHint(this.current.letter);
    if (!this.recorded) progress.record(this.current.letter, false);
    this.recorded = true;
  }

  begin() {
    unlockAudio();
    this.nextRound();
  }

  nextRound() {
    // When everything in play is learned, bring in another letter. Any letter coming up
    // for the first time is presented with its answer on screen, and does not count.
    const newLetter = progress.nextIntroduction();
    const letter = newLetter ?? progress.chooseLetter(this.recent);
    this.mode = newLetter || progress.isNew(letter) ? 'intro' : 'ask';
    this.current = this.exampleFor(letter);
    if (this.mode === 'ask') this.recent = [letter, ...this.recent].slice(0, 3);

    this.state = 'asking';
    this.prompts = 0;
    this.misses = 0;
    this.tipTimer?.remove();
    this.recorded = false;
    this.feedback.setText('');
    this.caption.setText(this.mode === 'intro' ? this.current.word : '');
    this.badge.setVisible(this.mode === 'intro');
    this.showHint(this.mode === 'intro' ? letter : '');
    this.showPicture(this.current.picture);
    this.ask({ first: true });
    this.scheduleRepeat();
  }

  // The settings menu is open: stop talking and stop the clock.
  pause() {
    stopSpeaking();
    this.repeatTimer?.remove();
    this.tipTimer?.remove();
    this.nextTimer?.remove();
  }

  // The settings menu closed: the letters in play may have changed, so start a fresh question.
  resume() {
    if (this.state !== 'start') this.nextRound();
  }

  onKey(event) {
    if (event.repeat || isSettingsOpen()) return;
    if (this.state === 'start') {
      this.begin();
      return;
    }
    if (this.state !== 'asking') return;
    const letter = letterFromKey(event);
    if (!letter) return;

    const correct = letter === this.current.letter;
    // Only the first key of a normal question counts as evidence of what is known.
    if (this.mode === 'ask' && !this.recorded) progress.record(this.current.letter, correct);
    this.recorded = true;
    if (correct) this.onRight(letter);
    else this.onWrong(letter);
  }

  showFeedback(letter, mark, color) {
    this.feedback.setText(`${letter} ${mark}`).setColor(color).setScale(0.4).setAlpha(1);
    this.tweens.killTweensOf(this.feedback);
    this.tweens.add({ targets: this.feedback, scale: 1, duration: 200, ease: 'Back.easeOut' });
  }

  onRight(letter) {
    this.state = 'celebrating';
    this.repeatTimer.remove();
    this.tipTimer?.remove();
    if (this.mode === 'intro') {
      progress.introduce(letter); // from now on it is asked like the others
    } else if (!this.hinted) {
      // no star when the answer had to be given away
      this.score += 1;
      this.updateCounter();
      this.tweens.add({ targets: this.counter, scale: 1.4, duration: 150, yoyo: true });
    }
    sfx.success();
    say(WELL_DONE);
    this.showFeedback(letter, '✅', GREEN);
    voyager.hint('');
    voyager.flash(voyager.GREEN, 1200);
    this.caption.setText(this.current.word);
    this.tweens.add({ targets: this.picture, y: CARD.y - 30, duration: 180, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
    this.nextTimer = this.time.delayedCall(2000, () => this.nextRound());
  }

  onWrong(letter) {
    this.misses += 1;
    sfx.reject();
    stopSpeaking();
    this.showFeedback(letter, '❌', RED);
    voyager.flash(voyager.RED, 600);
    this.tweens.add({ targets: this.feedback, alpha: 0, delay: 900, duration: 300 });
    this.tweens.add({ targets: this.picture, x: CARD.x + 12, duration: 50, yoyo: true, repeat: 3, onComplete: () => this.picture.setX(CARD.x) });
    if (this.mode === 'ask' && this.misses >= TIP_AFTER_MISSES) this.giveAway();
    this.scheduleRepeat(1300); // ask again shortly after a miss
  }
}

addFullscreenButton();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: '#ffe9b8',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: LettersScene,
});
