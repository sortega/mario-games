// A full-screen button for the bottom right corner, shared by all the games.
// While the game is full screen the screen is also kept awake (no screensaver,
// no dimming), using the browser's Screen Wake Lock.

const ENTER_ICON = '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />';
const EXIT_ICON = '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />';

let wakeLock = null;

// Holds the wake lock exactly while the page is full screen and visible.
// (The browser drops the lock by itself whenever the tab is hidden, so it has
// to be asked for again when the tab comes back.)
async function syncWakeLock() {
  const wanted = Boolean(document.fullscreenElement) && document.visibilityState === 'visible';
  if (wanted && !wakeLock) {
    try {
      const lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => {
        if (wakeLock === lock) wakeLock = null;
      });
      wakeLock = lock;
      if (!document.fullscreenElement) syncWakeLock(); // full screen ended while we were waiting
    } catch {
      // not supported, or refused (e.g. low battery): the game works the same
    }
  } else if (!wanted && wakeLock) {
    const lock = wakeLock;
    wakeLock = null;
    lock.release().catch(() => {});
  }
}

export function addFullscreenButton() {
  if (!document.fullscreenEnabled) return; // e.g. iPhone: nothing to offer

  const button = document.createElement('button');
  button.type = 'button';
  button.tabIndex = -1; // keep it out of the way of the keyboard: the games use Enter and Space
  button.style.cssText = `
    position: fixed; right: 12px; bottom: 12px; width: 48px; height: 48px; padding: 10px;
    border: 2px solid rgba(255, 255, 255, 0.8); border-radius: 12px;
    background: rgba(20, 20, 30, 0.55); color: #fff; cursor: pointer; opacity: 0.6;`;
  button.addEventListener('pointerenter', () => (button.style.opacity = '1'));
  button.addEventListener('pointerleave', () => (button.style.opacity = '0.6'));

  const render = () => {
    const full = Boolean(document.fullscreenElement);
    const label = full ? 'Exit full screen' : 'Full screen';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
      stroke-linecap="round" stroke-linejoin="round" style="display: block">${full ? EXIT_ICON : ENTER_ICON}</svg>`;
  };

  button.addEventListener('click', () => {
    button.blur(); // so the next key press goes to the game, not the button
    // The whole page goes full screen, not just the canvas, so that the HTML
    // drawn on top of the game (menus, help text, this button) stays visible.
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => {
    render();
    syncWakeLock();
  });
  document.addEventListener('visibilitychange', syncWakeLock);

  render();
  document.body.append(button);
}
