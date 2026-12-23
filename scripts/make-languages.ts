// Translate the caregiver's page once and keep the result, so the phone needs no AI and no connection later.
// Every line is translated back by a second call that has not seen the original; both are saved for a person to compare.
// Run: node --env-file=.env.local scripts/make-languages.ts sw vi
import fs from 'node:fs'
import { translate } from '../server/write.ts'
import { EN, LANGUAGES } from '../src/centre/words.ts'
const NAMES: Record<string, string> = { sw: 'Swahili', vi: 'Vietnamese', bn: 'Bengali', es: 'Spanish', fr: 'French', pt: 'Portuguese', hi: 'Hindi', ur: 'Urdu', id: 'Indonesian', tl: 'Filipino', ar: 'Arabic' }
for (const code of process.argv.slice(2).filter(c => LANGUAGES.some(l => l[0] === c) && NAMES[c])) {
  const old = fs.existsSync(`public/lang/${code}.json`) && !process.argv.includes('--all') ? JSON.parse(fs.readFileSync(`public/lang/${code}.json`, 'utf8')) : {}
  let words: Record<string, string> = old.words ?? {}, back: Record<string, string> = old.back ?? {} // lines that are already translated stay as they are
  for (let t = 0; t < 4 && Object.keys(words).length < Object.keys(EN).length; t++) {
    const left = Object.fromEntries(Object.entries(EN).filter(([k]) => !words[k]))
    try { const r = await translate(NAMES[code], left, process.env.GEMINI_API_KEY!); words = { ...words, ...r.words }; back = { ...back, ...r.back } } catch (e) { console.log(code, String(e).slice(0, 90)); await new Promise(r => setTimeout(r, 4000)) }
  }
  fs.writeFileSync(`public/lang/${code}.json`, JSON.stringify({ language: NAMES[code], made: 'Gemini 3.1 Flash-Lite, 23 December 2026. Not yet checked by a speaker.', words, back }, null, 1))
  console.log(code, Object.keys(words).length, 'of', Object.keys(EN).length)
}
