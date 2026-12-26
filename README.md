# Mario's Games

Small browser games for a young child, built with [Phaser 4](https://phaser.io) and [Vite](https://vite.dev).

| Game | What it is |
| --- | --- |
| 🚁 **Drone** (`games/drone/`) | Fly a pixel-art drone from Earth up to the moon, collecting targets on the way. Up to four players: the keyboard and the first gamepad share one drone, and each extra gamepad gets its own. |
| 🔤 **Letras** (`games/letras/`) | Learn the Spanish alphabet. A voice asks "Pulsa la eme de Manzana" and the child presses the letter. The game tracks how well each letter is known and picks what to ask next. |

## Running it

```sh
npm install
npm run dev      # dev server with hot reload
npm run build    # production build into dist/
npm run preview  # serve the build
```

The home page (`index.html`) links to each game.

## Publishing

Every push to `main` builds the games and publishes them at <https://sortega.github.io/mario-games/> (`.github/workflows/pages.yml`). This needs **Settings > Pages > Source** set to **GitHub Actions** in the repository.

## Controls

- **Drone**: arrow keys or a gamepad stick to fly, Enter (or any gamepad button) to switch the motor on and off.
- **Letras**: press the letter on the keyboard. After the question has been said three times, or after two wrong keys, a tip appears: the letter itself and a small on-screen keyboard with its key lit up. The first time a letter comes up, the voice says "¡Letra nueva!" and the tip is there from the start; that answer does not count towards the progress. Each letter starts with one example word and gains more as it is answered right. The gear button opens the settings, where you choose which letters are practised and can reset progress.

### Lighting up a ZSA Voyager (Letras)

In Chrome or Edge, Letras can light the keys of a [ZSA Voyager](https://www.zsa.io/voyager): the key to press blinks blue, with a faint glow around it, whenever the tip is on screen, and the whole keyboard flashes green for a right answer and red for a wrong key. Open the settings (gear button), press **Iluminar teclado Voyager** and pick the keyboard. The browser normally remembers the permission.

- It starts out assuming QWERTY and learns the real place of each letter once it has been typed twice, so on another layout type every letter twice, slowly. Ñ has no light until then.
- The other keys go dark while the game is in front; the usual lights come back when you switch away. If they ever don't, unplug the keyboard and plug it in again.
- The keyboard's own brightness setting still applies, and its lights must be switched on.

Both games have a full-screen button in the bottom right corner. While a game is full screen the screen is kept awake (no screensaver or dimming), in browsers that support the Screen Wake Lock.

Letras saves its progress in the browser's `localStorage`.

## Voice clips (Letras)

The Spanish voice is a set of pre-recorded mp3 clips in `games/letras/audio/`, generated with ElevenLabs and committed to the repo, so playing the game needs no API key. Any phrase without a clip falls back to the browser's own speech synthesis.

To record clips after changing the words or phrases, put `ELEVENLABS_API_KEY=...` in `.env` and run:

```sh
npm run voices                          # record whatever is missing
npm run voices -- --prune               # also delete clips no phrase uses any more
npm run voices -- --only 'Estrella|eñe' # only phrases matching this regex
```

Clips are named by a hash of the voice, model, language and text, so existing ones are never recorded twice. `games/letras/voces.html` (dev server only) lists every clip with a play button for review.
