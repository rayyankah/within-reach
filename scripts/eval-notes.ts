// Score the note reader on written test notes. Run: node --import ./scripts/ts.mjs --env-file=.env.local scripts/eval-notes.ts [model]
import fs from 'node:fs'
import { extract, MODEL } from '../server/extract.ts'
const model = process.argv[2] ?? MODEL, notes = JSON.parse(fs.readFileSync('scripts/notes.json', 'utf8')), F = ['is_report', 'hazard', 'distance_m', 'fenced', 'children_nearby']
const res = await Promise.all(notes.map(async (t: any, i: number) => {
  await new Promise(r => setTimeout(r, i * 400)); const t0 = Date.now()
  try { const g: any = await extract({ text: t.n }, process.env.GEMINI_API_KEY!, model); const bad = F.filter(f => !(f === 'fenced' && t.fenced === null) && !(typeof t[f] === 'number' ? Math.abs((g[f] ?? -99) - t[f]) <= 0.6 : (t[f] ?? null) === (g[f] ?? null))); return { i, ok: !bad.length, ms: Date.now() - t0, bad: bad.map(f => `${f}: got ${g[f]}, want ${t[f]}`), got: g } }
  catch (e: any) { return { i, ok: false, ms: Date.now() - t0, bad: [e.message], got: null } }
}))
const ms = res.map(r => r.ms).sort((a, b) => a - b)
console.log(`${model}: ${res.filter(r => r.ok).length}/${res.length} fully right, median ${ms[ms.length >> 1]} ms`); for (const r of res) if (!r.ok) console.log(' ', r.i, r.bad.join('; '))
fs.writeFileSync(`results/notes-${model}.json`, JSON.stringify(res, null, 1))
