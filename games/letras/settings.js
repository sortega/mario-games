// The settings menu: a plain HTML panel on top of the game.

import { ALPHABET, info, setInScope, reset } from './progress.js';
import * as voyager from './voyager.js';

const gear = document.getElementById('settings-open');
const panel = document.getElementById('settings');
const grid = document.getElementById('settings-letters');
const closeButton = document.getElementById('settings-close');
const resetButton = document.getElementById('settings-reset');
const voyagerButton = document.getElementById('settings-voyager');
const voyagerNote = document.getElementById('settings-voyager-note');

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

// The button that connects the light-up keyboard. Hidden in browsers that can't do it.
export function renderVoyager(problem = '') {
  const connected = voyager.isConnected();
  voyagerButton.hidden = !voyager.isSupported();
  voyagerButton.textContent = connected ? '⌨️ Desconectar Voyager' : '⌨️ Iluminar teclado Voyager';
  voyagerNote.textContent =
    problem ||
    (connected
      ? 'Teclado conectado. Si sus letras no están en orden QWERTY (o tiene Ñ), escribe cada una dos veces, despacio, para que el juego aprenda dónde están.'
      : '');
  voyagerNote.hidden = !voyagerNote.textContent;
}

async function toggleVoyager() {
  try {
    await (voyager.isConnected() ? voyager.disconnect() : voyager.connect());
    renderVoyager();
  } catch (error) {
    console.warn('Voyager:', error);
    renderVoyager('No se ha podido conectar con el teclado. Cierra Keymapp u otros programas que lo usen y prueba otra vez.');
  }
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
  renderVoyager();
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
  voyagerButton.addEventListener('click', () => {
    voyagerButton.blur(); // so typing letters afterwards does not press it again
    toggleVoyager();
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
