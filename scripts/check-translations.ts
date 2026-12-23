// Does the fact check catch a translation that changed a fact, and does it leave a good one alone?
// Run: node --import ./scripts/ts.mjs --env-file=.env.local scripts/check-translations.ts
import fs from 'node:fs'
import { withBackup } from '../server/gemini.ts'
import { compare, translate } from '../server/write.ts'
const key = process.env.GEMINI_API_KEY!, run = <T>(f: (m: string) => Promise<T>) => withBackup(f)
const M = 'Dear parents, a free childcare centre called “Bukabooli 23” is opening near you. It is open six mornings a week from nine to one, and two trained carers look after the children. Children aged one to four are welcome. If your child is one or two years old, please come first. Tell us if you want a place.'
// The first one really came back from the AI for Luganda on 23 December 2026. The others change one fact each.
const WRONG = [
  'Dear parents, the free childcare center in Bukabooli closes on the 23rd. It is open six days a week from 11 AM to 5 PM, and two trained staff look after the children. Children between one and four years old are welcome. If your child is one or two years old, please come first. Let us know if you want a spot.',
  ...([['nine to one', 'nine to five'], ['six mornings', 'three mornings'], ['aged one to four', 'aged four to six'], ['a free childcare', 'a paid childcare'], ['one or two years old, please come first', 'one or two years old, please stay at home'], ['is opening', 'is closing'], ['two trained carers', 'two untrained carers']] as const).map(([a, b]) => { if (!M.includes(a)) throw new Error(a); return M.replace(a, b) }),
]
const SAME = [
  'Hello parents. A free childcare center called "Bukabooli 23" will open near you. It is open 6 mornings a week, from 9 am to 1 pm, with 2 trained caregivers. Children aged 1 to 4 can join. If your child is 1 or 2, please come first. Let us know if you want a spot.',
  'Dear mothers and fathers, a free nursery named Bukabooli 23 is starting close to your home. It opens from nine until one on six mornings each week. Two trained carers take care of the children. We welcome children from one to four years old. Please come first if your child is one or two. Tell us if you would like a place.',
  M,
]
const LANGS = (process.argv[2] ?? 'Luganda,Swahili,Vietnamese,Bengali,Hausa,Khmer,Urdu,Spanish').split(',')
const all = async <A, B>(l: A[], f: (a: A) => Promise<B>, n = 4) => { const out: B[] = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) { const j = i++; for (let k = 0; ; k++) try { out[j] = await f(l[j]); break } catch (e) { if (k > 2) { out[j] = String(e) as B; break } await new Promise(r => setTimeout(r, 2500)) } } })); return out }
const [wrong, same, live] = await Promise.all([all(WRONG, w => compare({ m: M }, { m: w }, key, run), 2), all(SAME, w => compare({ m: M }, { m: w }, key, run), 1), all(LANGS, async l => ({ language: l, ...(await translate(l, { m: M }, key, undefined, true)) }), 2)])
const result = { caught: wrong.filter(w => Array.isArray(w) && w.length).length, wrong: WRONG.length, falseAlarms: same.filter(w => !Array.isArray(w) || w.length).length, same: SAME.length, message: M, wrongAnswers: wrong, sameAnswers: same, live }
fs.writeFileSync('results/translation-check.json', JSON.stringify(result, null, 1))
console.log(`caught ${result.caught} of ${result.wrong}, false alarms ${result.falseAlarms} of ${result.same}`); same.forEach(s => console.log('  same:', JSON.stringify(s)))
for (const l of live) console.log(typeof l === 'string' ? l : `${l.language}: ${l.changed.length ? JSON.stringify(l.changed) : 'no difference'}`)
