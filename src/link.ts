// A plan as a link: the budget, the planner's decisions and the marked water. Notes are left out, because they may be personal.
import type { SavedReport } from './state'
interface Shared { k: number; fair: boolean; must: string[]; never: string[]; reports: SavedReport[]; kids: number | null }

export function toLink(s: Shared): string {
  const small = { k: s.k, f: s.fair ? 1 : 0, m: s.must, n: s.never, c: s.kids ?? 0, r: s.reports.slice(0, 60).map(r => [Math.round(r.x), Math.round(r.y), r.fenced[0], r.children, r.kind, r.example ? 1 : 0]) }
  return '#plan=' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(small)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function fromLink(hash: string): Partial<Shared> {
  const code = hash.match(/^#plan=([\w-]+)$/)?.[1]
  if (!code) return {}
  try {
    const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))))
    const words = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 200) : [])
    const reports = (Array.isArray(j.r) ? j.r : []).slice(0, 60).filter((r: any) => Array.isArray(r) && Number.isFinite(r[0]) && Number.isFinite(r[1])).map((r: any, i: number): SavedReport => ({
      id: i + 1, x: r[0], y: r[1], fenced: r[2] === 'y' ? 'yes' : r[2] === 'n' ? 'no' : 'unknown', children: Number.isInteger(r[3]) && r[3] >= 0 && r[3] <= 100 ? r[3] : null, kind: typeof r[4] === 'string' ? r[4].slice(0, 20) : null, note: '', example: !!r[5] }))
    return { k: Math.min(60, Math.max(1, Math.round(Number(j.k)) || 20)), fair: j.f !== 0, must: words(j.m), never: words(j.n), reports, kids: Number.isInteger(j.c) && j.c > 0 && j.c < 1e6 ? j.c : null }
  } catch { return {} }
}
