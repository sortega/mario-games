// Records the voice clips for the letters game with ElevenLabs.
//
//   npm run voices            record whatever is missing
//   npm run voices -- --prune also delete clips no phrase uses any more
//   npm run voices -- --only 'Estrella|eñe'
//                             record only the phrases matching this regular
//                             expression (to try a voice out before recording everything)
//
// Clips are cached on disk: a clip's file name is a hash of the voice, the model,
// the language and the text, so a phrase that already has its file is never recorded again.
// Changing a word (or the voice) only records the new phrases.
// Needs ELEVENLABS_API_KEY in .env. The key is only used here, never in the game.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { allPhrases } from '../games/letras/phrases.js';

const VOICE_ID = 'SDVJaMLoJa7wc3s2sn7d';
// eleven_v3 accepts language_code, which forces Spanish. eleven_multilingual_v2
// does not: it guesses the language from the text, and with phrases this short
// it sometimes read them as English ("hache" came out as "aitch").
const MODEL_ID = 'eleven_v3';
const LANGUAGE = 'es';
const FORMAT = 'mp3_44100_128';
const PARALLEL = 2;

const dir = resolve(import.meta.dirname, '../games/letras/audio');
const apiKey = process.env.ELEVENLABS_API_KEY;
const prune = process.argv.includes('--prune');
const onlyAt = process.argv.indexOf('--only');
const only = onlyAt === -1 ? null : new RegExp(process.argv[onlyAt + 1]);

const fileFor = (text) =>
  `${createHash('sha256').update(`${VOICE_ID}|${MODEL_ID}|${LANGUAGE}|${FORMAT}|${text}`).digest('hex').slice(0, 16)}.mp3`;

async function record(text) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=${FORMAT}`, {
      method: 'POST',
      headers: { 'xi-api-key': apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({ text, model_id: MODEL_ID, language_code: LANGUAGE }),
    });
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    const busy = response.status === 429 || response.status >= 500;
    if (!busy || attempt >= 4) throw new Error(`ElevenLabs said ${response.status}: ${(await response.text()).slice(0, 300)}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

mkdirSync(dir, { recursive: true });
const phrases = [...new Set(allPhrases())];
const manifest = Object.fromEntries(phrases.map((text) => [text, fileFor(text)]));
const notRecorded = phrases.filter((text) => !existsSync(resolve(dir, manifest[text])));
const missing = only ? notRecorded.filter((text) => only.test(text)) : notRecorded;
console.log(`${phrases.length} phrases, ${phrases.length - notRecorded.length} already recorded, ${missing.length} to record`);

if (missing.length && !apiKey) {
  console.error('ELEVENLABS_API_KEY is not set (expected in .env).');
  process.exit(1);
}

let failed = 0;
const queue = [...missing];
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let text = queue.shift(); text !== undefined; text = queue.shift()) {
      try {
        writeFileSync(resolve(dir, manifest[text]), await record(text));
        console.log(`  recorded: ${text}`);
      } catch (error) {
        failed += 1;
        console.error(`  FAILED: ${text} (${error.message})`);
      }
    }
  }),
);

// The game looks clips up here. Only phrases whose file exists are listed.
const recorded = Object.fromEntries(Object.entries(manifest).filter(([, file]) => existsSync(resolve(dir, file))));
writeFileSync(resolve(dir, 'manifest.json'), `${JSON.stringify(recorded, null, 2)}\n`);

const used = new Set(Object.values(manifest));
const orphans = readdirSync(dir).filter((f) => f.endsWith('.mp3') && !used.has(f));
if (prune) orphans.forEach((f) => unlinkSync(resolve(dir, f)));
if (orphans.length) console.log(`${orphans.length} unused clips ${prune ? 'deleted' : 'kept (run with --prune to delete them)'}`);

console.log(`${Object.keys(recorded).length}/${phrases.length} phrases have a clip${failed ? `, ${failed} failed` : ''}`);
process.exit(failed ? 1 : 0);
