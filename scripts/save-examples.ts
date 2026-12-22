// Real model answers for the on-screen examples, used only if the AI service is down.
import fs from 'node:fs'
import { read } from '../server/extract.ts'
const notes = [
  ['es', 'Spanish', 'Detrás de la cocina hay una zanja con agua, a diez pasos. No tiene cerca.'],
  ['vi', 'Vietnamese', 'Con kênh ở ngay trước nhà, cách sáu mét, không có hàng rào. Có ba đứa nhỏ.'],
  ['sw', 'Swahili', 'Kuna bwawa karibu na nyumba yetu, mita ishirini. Hakuna uzio.'],
  ['bn', 'Bangla', 'আমাদের কেন্দ্রের পাশে একটা ডোবা আছে, ঘর থেকে দশ হাত দূরে। কোনো বেড়া নাই।'],
]
const ask = async (n: string) => { for (let i = 0; ; i++) try { return await read({ text: n }, process.env.GEMINI_API_KEY!) } catch (e) { if (i > 3) throw e; await new Promise(r => setTimeout(r, 2500)) } }
const out = await Promise.all(notes.map(async ([lang, language, note]) => ({ lang, language, note, ...await ask(note) })))
fs.writeFileSync('src/saved.json', JSON.stringify(out, null, 1)); for (const o of out) console.log(o.language, o.hazard.hazard, o.hazard.distance_m, o.hazard.fenced, o.hazard.children_nearby, '|', o.hazard.summary_en)
