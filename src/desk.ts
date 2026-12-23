// A private line between one office and the phones of its caregivers. A count is locked on the phone and opened in the office.
// The key is only in the code that the caregiver scans, so the server that passes the count on cannot read it.
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))

export const isSecret = (s: unknown): s is string => typeof s === 'string' && /^[\w-]{22}$/.test(s)
export const newSecret = () => b64(crypto.getRandomValues(new Uint8Array(16)))
export interface Line { room: string; slot: (centre: string) => Promise<string>; lock: (centre: string, text: string) => Promise<string>; unlock: (centre: string, box: string) => Promise<string | null> }

export async function line(secret: string): Promise<Line> {
  const key = await crypto.subtle.importKey('raw', await hash(`key/${secret}`), 'AES-GCM', false, ['encrypt', 'decrypt'])
  const slot = async (centre: string) => b64(await hash(`slot/${secret}/${centre}`)).slice(0, 12)
  const how = async (iv: Uint8Array, centre: string) => ({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: new TextEncoder().encode(await slot(centre)) }) // a box only opens for its own centre
  return {
    room: b64(await hash(`room/${secret}`)).slice(0, 22), slot,
    lock: async (centre, text) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt(await how(iv, centre), key, new TextEncoder().encode(text))), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); return b64(all) },
    unlock: async (centre, box) => { try { const all = bytes(box); return new TextDecoder().decode(await crypto.subtle.decrypt(await how(all.slice(0, 12), centre), key, all.slice(12) as BufferSource)) } catch { return null } },
  }
}
export async function post(body: unknown): Promise<any> {
  const r = await fetch('/api/desk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(9000) })
  if (!r.ok) throw new Error(`desk ${r.status}`); return r.json()
}
