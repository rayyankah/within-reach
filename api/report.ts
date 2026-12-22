import { read } from '../server/extract.js'

// Vercel function. The AI key stays on the server.
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const key = process.env.GEMINI_API_KEY
  if (!key) return res.status(503).json({ error: 'The AI key is not set on this server' })
  try {
    const { text, audio } = req.body ?? {}
    res.status(200).json(await read({ text, audio }, key))
  } catch (e: any) { res.status(502).json({ error: String(e.message ?? e) }) }
}
