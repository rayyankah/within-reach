// Held-out notes: written before the first run, prompt not changed afterwards. node --env-file=.env.local scripts/eval-heldout.ts [heldout|languages] [again] [retry]
// "again" keeps the first result and writes a second file. "retry" asks again only for notes the AI service did not answer.
import fs from 'node:fs'
import { read } from '../server/extract.ts'
const set = process.argv[2] === 'languages' ? 'languages' : 'heldout', file = `results/${set}${process.argv.includes('again') ? '-again' : ''}.json`
const notes = JSON.parse(fs.readFileSync(`scripts/notes-${set}.json`, 'utf8')), F = ['is_report', 'hazard', 'distance_m', 'fenced', 'children_nearby']
const same = (w: any, g: any, f: string) => Array.isArray(w) ? (f === 'distance_m' ? g !== null && g >= w[0] && g <= w[1] : w.includes(g)) : typeof w === 'number' ? Math.abs((g ?? -99) - w) <= Math.max(0.6, w * 0.03) : (w ?? null) === (g ?? null)
const old = process.argv.includes('retry') ? JSON.parse(fs.readFileSync(file, 'utf8')).res : []
const res = await Promise.all(notes.map(async (t: any, i: number) => {
  if (old[i] && !old[i].error) return old[i]
  await new Promise(r => setTimeout(r, old.length ? i * 300 : i * 1700)); const t0 = Date.now()
  try { const { hazard: g, model } = await read({ text: t.n }, process.env.GEMINI_API_KEY!) as any; return { i, model, ms: Date.now() - t0, wrong: F.filter(f => !same(t[f], g[f], f)).map(f => ({ f, want: t[f], got: g[f] })), got: g } }
  catch (e: any) { return { i, error: e.message } }
}))
const done = res.filter((r: any) => !r.error) as any[], ms = done.map(r => r.ms).sort((a, b) => a - b)
const sum = { notes: notes.length, answered: done.length, fullyRight: done.filter(r => !r.wrong.length).length, perField: Object.fromEntries(F.map(f => [f, done.filter(r => !r.wrong.some((w: any) => w.f === f)).length])), medianMs: ms[ms.length >> 1] }
console.log(JSON.stringify(sum)); for (const r of res as any[]) if (r.error || r.wrong.length) console.log(r.i, r.error ?? JSON.stringify(r.wrong))
fs.writeFileSync(file, JSON.stringify({ sum, res }, null, 1))
