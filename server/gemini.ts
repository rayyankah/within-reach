// One careful way to call Gemini: JSON only, a time limit, and a backup model when the first is busy.
export const MODEL = 'gemini-3.1-flash-lite'
export const BACKUP = 'gemini-3.5-flash-lite'
export interface Call { prompt: string; parts: object[]; schema: object; timeout: number }

export async function call<T>({ prompt, parts, schema, timeout }: Call, key: string, model = MODEL): Promise<T> {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(timeout),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: prompt }] }, contents: [{ role: 'user', parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: schema } }),
  })
  if (!r.ok) throw new Error(r.status === 429 ? 'The free AI quota is used up for now' : `AI service error ${r.status}`)
  const j: any = await r.json()
  const out = j.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('')
  if (!out) throw new Error('The AI gave no answer')
  return JSON.parse(out)
}

const BUSY = /AI service error 5/, SWITCH = /quota|AI service error 5|timeout/i
/** Try the main model, then the backup, then the main one once more if both only said they were busy.
 *  If the main model is silent for longer than `patience`, the backup starts too and the first good answer is used. */
export async function withBackup<T>(run: (model: string) => Promise<T>, pause = 1200, patience = 5000): Promise<{ out: T; model: string }> {
  const on = (model: string) => run(model).then(out => ({ out, model })), main = on(MODEL)
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const quick = await Promise.race([main, new Promise<null>(r => { timer = setTimeout(() => r(null), patience) })])
    if (quick) return quick
  } catch (first) {
    if (!SWITCH.test(String(first))) throw first
    try { return { out: await run(BACKUP), model: BACKUP } }
    catch (second) {
      if (!BUSY.test(String(first)) || !BUSY.test(String(second))) throw plain(second)
      await new Promise(r => setTimeout(r, pause))
      try { return { out: await run(MODEL), model: MODEL } } catch (third) { throw plain(third) }
    }
  } finally { clearTimeout(timer) }
  try { return await Promise.any([main, on(BACKUP)]) } catch (both) { throw plain((both as AggregateError).errors[1]) }
}
/** What a visitor should read instead of an error code. */
const plain = (e: unknown) => (/AI service error 5|timeout/i.test(String(e)) ? new Error('Google\u2019s AI is busy right now. Please try again in a moment.') : e)
