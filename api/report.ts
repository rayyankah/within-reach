import { read } from '../server/extract.js'
import { allowed, sameSite } from '../server/guard.js'

// Vercel function. The AI key stays on the server and notes are not stored or logged.
export default async function handler(req: any, res: any) {
  res.setHeader('cache-control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (!sameSite(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Open this from the Within Reach site' })
  if (!allowed(String(req.headers['x-forwarded-for'] ?? 'unknown').split(',')[0])) return res.status(429).json({ error: 'Too many notes in one minute. Please wait a little.' })
  const key = process.env.GEMINI_API_KEY
  if (!key) return res.status(503).json({ error: 'The AI key is not set on this server' })
  try {
    const { text, audio } = req.body ?? {}
    res.status(200).json(await read({ text, audio }, key))
  } catch (e: any) { res.status(502).json({ error: String(e.message ?? e) }) }
}
