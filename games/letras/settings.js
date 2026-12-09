// The settings menu: a plain HTML panel on top of the game.

import { ALPHABET, info, setInScope, reset } from './progress.js';

const gear = document.getElementById('settings-open');
const panel = document.getElementById('settings');
const grid = document.getElementById('settings-letters');
const closeButton = document.getElementById('settings-close');
const resetButton = document.getElementById('settings-reset');

let handlers = { onOpen() {}, onClose() {} };
let resetArmed = false;

function render() {
  grid.replaceChildren(
    ...ALPHABET.map((letter) => {
      const { inScope, tries, level, learned } = info(letter);
      const percent = Math.round(level * 100);
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `tile${inScope ? ' on' : ''}${learned ? ' learned' : ''}`;
      tile.setAttribute('aria-pressed', String(inScope));
      tile.title = tries > 0 ? `${letter}: ${percent} % · ${tries} preguntas` : `${letter}: sin preguntar todavía`;
      tile.innerHTML = `
        <span class="tile-letter">${letter}</span>
        <span class="tile-bar"><span style="width: ${tries > 0 ? percent : 0}%"></span></span>
        <span class="tile-percent">${tries > 0 ? `${percent} %` : '—'}</span>`;
      tile.addEventListener('click', () => {
        setInScope(letter, !inScope);
        render();
      });
      return tile;
    }),
  );
}

function disarmReset() {
  resetArmed = false;
  resetButton.textContent = 'Borrar progreso';
}

export function isSettingsOpen() {
  return !panel.hidden;
}

function open() {
  if (isSettingsOpen()) return;
  disarmReset();
  render();
  panel.hidden = false;
  handlers.onOpen();
}

function close() {
  if (!isSettingsOpen()) return;
  panel.hidden = true;
  handlers.onClose();
}

export function initSettings(newHandlers) {
  handlers = newHandlers;
  gear.addEventListener('click', () => {
    gear.blur(); // so the next key press goes to the game, not the button
    open();
  });
  closeButton.addEventListener('click', close);
  panel.addEventListener('click', (event) => {
    if (event.target === panel) close(); // click on the dimmed area outside the box
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  // asks twice before wiping everything
  resetButton.addEventListener('click', () => {
    if (!resetArmed) {
      resetArmed = true;
      resetButton.textContent = '¿Seguro? Pulsa otra vez para borrar';
      return;
    }
    reset();
    disarmReset();
    render();
  });
}
