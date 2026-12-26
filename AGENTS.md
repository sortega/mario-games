# AGENTS.md

Small browser games for a young child. Phaser 4 + Vite, plain JavaScript (ES modules), no framework, no TypeScript, no test suite or linter.

## Commands

- `npm run dev` — dev server
- `npm run build` — production build into `dist/`; run it to check that a change still builds
- `npm run voices` — record missing voice clips for Letras (needs `ELEVENLABS_API_KEY` in `.env`, calls a paid API; don't run it unless asked)

## Layout

- `index.html` — home page linking to each game
- `games/<name>/` — one self-contained game per folder, with its own `index.html` and `main.js`
- `games/drone/` — `main.js` (the whole game), `sfx.js` (WebAudio-synthesized sounds, no audio files)
- `games/letras/` — Spanish alphabet game:
  - `words.js` — letter names and the `[letter, word, picture]` list
  - `phrases.js` — everything the voice can say; shared by the game and the recording script
  - `progress.js` — per-letter Bayesian (Beta) model of what the child knows, saved in `localStorage`
  - `sound.js` — sound effects and voice playback (recorded clip, else browser speech)
  - `settings.js` — HTML settings panel over the game
  - `voyager.js` — lights up keys on a ZSA Voyager keyboard over WebHID (Chrome/Edge only, optional); learns the keyboard's layout from key presses
  - `art.js` — hand-drawn pictures for words that have no emoji
  - `audio/` — recorded mp3 clips plus `manifest.json` (phrase -> file); generated, committed
  - `voces.html` — dev-only page to listen to every clip
- `games/shared/fullscreen.js` — the full-screen button (also keeps the screen awake while full screen); every game calls `addFullscreenButton()`
- `scripts/generate-voices.mjs` — records the clips with ElevenLabs
- `.github/workflows/pages.yml` — publishes to GitHub Pages on every push to `main`. The site is served from `/mario-games/`, so never write addresses that start at `/`; keep them relative or use Vite's base URL

## Adding a game

1. Create `games/<name>/index.html` and `main.js`.
2. Call `addFullscreenButton()` from `../shared/fullscreen.js` in `main.js`.
3. Add the HTML entry to `rollupOptions.input` in `vite.config.js`, or the build will skip it.
4. Link it from the root `index.html`.

## Conventions

- Games share nothing but the Phaser dependency and `games/shared/`; keep each one self-contained in its folder.
- Canvas size is 960x540. Tunable numbers live as named constants at the top of the file, with a short comment.
- Comments are plain and explain why, written so a non-expert can follow them. Match that style.
- Drone is in English; Letras's on-screen text and speech are in Spanish (code and comments stay in English).
- Art is drawn in code or uses emoji; there are no image assets.

## Letras voice clips

- Never edit `games/letras/audio/` by hand. File names are a hash of voice, model, language and text; `manifest.json` is written by the script.
- Changing a word or phrase in `words.js` / `phrases.js` leaves that phrase without a clip until `npm run voices` is run. The game still works (browser speech fallback), but say so when you make such a change.
- Spellings in `LETTER_NAMES` are tuned for how the recorded voice pronounces them (e.g. `í` with an accent); don't "correct" them.
- `.env` holds the API key and is git-ignored. Never commit it or use the key in game code.
