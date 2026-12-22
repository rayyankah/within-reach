// Real model answers for the three on-screen examples, used only if the AI service is down.
import fs from 'node:fs'
import { read } from '../server/extract.ts'
const all = JSON.parse(fs.readFileSync('scripts/notes.json', 'utf8')), out = []
for (const i of [0, 6, 4]) { const r = await read({ text: all[i].n }, process.env.GEMINI_API_KEY!); out.push({ note: all[i].n, ...r }) }
fs.writeFileSync('src/saved.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out[1], null, 1))
