// Keep strangers from using up the free AI quota through this endpoint.
const seen = new Map<string, number[]>()

export function allowed(who: string, now = Date.now(), limit = 12, windowMs = 60_000): boolean {
  const recent = (seen.get(who) ?? []).filter(t => now - t < windowMs)
  if (recent.length >= limit) { seen.set(who, recent); return false }
  recent.push(now); seen.set(who, recent)
  if (seen.size > 5000) for (const [k, v] of seen) if (now - v[v.length - 1] > windowMs) seen.delete(k)
  return true
}

/** Browsers send Origin with every POST. Accept only pages served from this same host. */
export function sameSite(origin: string | undefined, host: string | undefined): boolean {
  if (!origin || !host) return false
  try { return new URL(origin).host === host } catch { return false }
}
