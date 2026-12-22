// Pipe test only: synthetic Bangla speech -> note reader. Real recordings are tested separately.
import fs from 'node:fs'
import { read } from '../server/extract.ts'
const key = process.env.GEMINI_API_KEY!, all = JSON.parse(fs.readFileSync('scripts/notes.json', 'utf8'))
async function speak(text: string) {
  for (const m of ['gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts']) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } } }) }).catch(e => e)
    const j: any = r.ok ? await r.json() : null, d = j?.candidates?.[0]?.content?.parts?.[0]?.inlineData
    if (d) return { m, d }
    console.log('  no speech from', m, r.status ?? r.message)
  }
}
const out = await Promise.all([0, 4, 5].map(async i => {
  const s = await speak(all[i].n); if (!s) return { i, error: 'no speech' }
  let data = s.d.data, mime = s.d.mimeType
  if (/L16|pcm/i.test(mime)) { const pcm = Buffer.from(data, 'base64'), rate = +(mime.match(/rate=(\d+)/)?.[1] ?? 24000), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); data = Buffer.concat([h, pcm]).toString('base64'); mime = 'audio/wav' }
  const t = Date.now(), r = await read({ audio: { data, mime } }, key); return { i, voice: s.m, ms: Date.now() - t, said: all[i].n, ...r.hazard }
}))
for (const o of out as any[]) console.log(o.i, o.error ?? `${o.ms} ms | ${o.hazard} | ${o.distance_m} m (${o.distance_words}) | fence ${o.fenced} | kids ${o.children_nearby}\n   heard: ${o.heard}`)
fs.writeFileSync('results/audio-synthetic.json', JSON.stringify(out, null, 1))
