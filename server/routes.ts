// The six things the server does. Used by the Vercel functions in api/ and by the local dev server.
import { ask } from './ask.js'
import { children } from './children.js'
import { desk } from './desk.js'
import { read } from './extract.js'
import { allowed, sameSite } from './guard.js'
import { look } from './look.js'
import { write } from './write.js'

export const ROUTES: Record<string, (body: any, key: string) => Promise<unknown>> = {
  report: (b, key) => read({ text: b.text, audio: b.audio }, key),
  ask: (b, key) => ask(b, key),
  look: (b, key) => look(b.image, key),
  write: (b, key) => write(b, key),
  children: b => children(b), // these two do not use AI
  desk: b => desk(b),
}

/** The AI key stays on the server. Notes, photos and questions are not stored or logged. */
export const serve = (name: string) => async (req: any, res: any) => {
  res.setHeader('cache-control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (!sameSite(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Open this from the Within Reach site' })
  const who = String(req.headers['x-forwarded-for'] ?? 'unknown').split(',')[0]
  if (!(name === 'desk' ? allowed(`desk/${who}`, Date.now(), 90) : allowed(who))) return res.status(429).json({ error: 'Too many requests in one minute. Please wait a little.' })
  const key = process.env.GEMINI_API_KEY
  if (!key && name !== 'children' && name !== 'desk') return res.status(503).json({ error: 'The AI key is not set on this server' })
  try { res.status(200).json(await ROUTES[name](req.body ?? {}, key ?? '')) }
  catch (e: any) { res.status(502).json({ error: String(e.message ?? e) }) }
}
