// What the office and a centre's phone share: the centre's link, the register, and the count that goes back to the office.
// The link also holds the key that locks each count on its way (src/desk.ts). Children's names never leave the phone. The count for the office holds numbers only.
export interface Child { id: number; name: string; age: number; water: boolean; adult: string; phone: string }
/** here: in the centre. coming: on the way. home: with an adult. looking: nobody answered, someone has gone to look. */
export type Mark = 'here' | 'coming' | 'home' | 'looking'
export interface Day { date: string; marks: Record<number, { s: Mark; at: number; asked?: number }>; left: Record<number, number>; closed: number | null }
export interface Kit { id: string; place: string; where: string; lat: number; lon: number; lang: string; key?: string }
/** c centre, d date, t minutes after midnight, e enrolled, h here, w with an adult or on the way, q nobody knows yet, l being looked for, y children aged 1 and 2 [here, enrolled], m minutes until everyone was accounted for */
export interface Count { c: string; d: string; t: number; e: number; h: number; w: number; q: number; l: number; y: [number, number]; m: number | null; sample?: boolean }

export const OPENS = 9 * 60, CUTOFF = 30 // minutes: the register is checked half an hour after opening
export const YOUNG = 2 // ages 1 and 2 drown most often and attend least (Injury Prevention, 2022)
export const freshDay = (date: string): Day => ({ date, marks: {}, left: {}, closed: null })

/** Who to ask about first: the youngest with water beside the home, then the youngest, then the others beside water. */
export const urgency = (c: Child) => (c.age <= YOUNG ? 2 : 0) + (c.water ? 1.5 : 0) - c.age / 100
export const unknown = (children: Child[], day: Day) => children.filter(c => { const s = day.marks[c.id]?.s; return s !== 'here' && s !== 'home' }).sort((a, b) => urgency(b) - urgency(a) || a.id - b.id)
/** The morning can only be closed when every child has gone home and nobody is missing. */
export const canClose = (children: Child[], day: Day) => children.every(c => { const s = day.marks[c.id]?.s; return s === 'home' || (s === 'here' && day.left[c.id] !== undefined) })

export function count(id: string, children: Child[], day: Day, now: number): Count {
  const n = (f: (c: Child) => boolean) => children.filter(f).length, s = (c: Child) => day.marks[c.id]?.s, young = children.filter(c => c.age <= YOUNG)
  const open = children.filter(c => s(c) !== 'here' && s(c) !== 'home'), late = children.filter(c => (day.marks[c.id]?.at ?? 0) > OPENS + CUTOFF)
  return { c: id, d: day.date, t: Math.round(now), e: children.length, h: n(c => s(c) === 'here'), w: n(c => s(c) === 'home' || s(c) === 'coming'), q: n(c => !s(c)), l: n(c => s(c) === 'looking'), y: [young.filter(c => s(c) === 'here').length, young.length],
    m: open.length ? null : Math.max(0, ...late.map(c => Math.round(day.marks[c.id].at - OPENS - CUTOFF))) }
}
export const clock = (m: number) => `${Math.floor(m / 60) % 24}:${String(Math.floor(m) % 60).padStart(2, '0')}`
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const pack = (v: unknown) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(v)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const unpack = (s: string): any => { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))) } catch { return null } }
const text = (v: unknown, most: number) => (typeof v === 'string' ? v.slice(0, most) : '')
export const kitLink = (k: Kit) => `#kit=${pack([k.id, k.place, k.where, +k.lat.toFixed(5), +k.lon.toFixed(5), k.lang, ...(k.key ? [k.key] : [])])}`
export function readKit(hash: string): Kit | null {
  const v = unpack(hash.match(/^#kit=([\w-]+)$/)?.[1] ?? ''); if (!Array.isArray(v) || !v[0] || !Number.isFinite(v[3]) || !Number.isFinite(v[4])) return null
  const place = text(v[1], 300); if (!place.startsWith('?')) return null // only ever a query on this same site
  return { id: text(v[0], 90), place, where: text(v[2], 120), lat: v[3], lon: v[4], lang: text(v[5], 30) || 'en', ...(/^[\w-]{22}$/.test(v[6]) ? { key: v[6] } : {}) }
}
export const countLink = (c: Count) => `#day=${pack([c.c, c.d, c.t, c.e, c.h, c.w, c.q, c.l, ...c.y, c.m, ...(c.sample ? [1] : [])])}`
export function readCount(link: string): Count | null {
  const v = unpack(link.match(/#day=([\w-]+)/)?.[1] ?? ''); if (!Array.isArray(v) || typeof v[0] !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v[1])) return null
  const n = v.slice(2, 10).map(Number); if (n.some(x => !Number.isInteger(x) || x < 0 || x > 1500) || n[1] > 200 || n[2] + n[3] + n[4] + n[5] !== n[1] || n[6] > n[7] || n[7] > n[1]) return null
  return { c: v[0].slice(0, 90), d: v[1], t: n[0], e: n[1], h: n[2], w: n[3], q: n[4], l: n[5], y: [n[6], n[7]], m: Number.isInteger(v[10]) && v[10] >= 0 ? v[10] : null, ...(v[11] === 1 ? { sample: true } : {}) }
}
/** Where the phone leaves its count for an office page open in the same browser. */
export const SPOT = 'within-reach/count'
