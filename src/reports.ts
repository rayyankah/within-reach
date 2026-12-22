import type { Cell } from './solver'

export interface Home { x: number; y: number; cell: number; near: boolean }
export interface Report { x: number; y: number; fenced: 'yes' | 'no' | 'unknown'; children: number | null }

/**
 * Move children into the "beside water" group after confirmed reports.
 * Share of a cell = homes within `radius` metres of any water / all mapped homes in the cell.
 * If the caregiver gave a number of children, at least that many are moved.
 * Water with a good fence is kept on the map but does not change priority.
 */
export function applyReports(cells: Cell[], homes: Home[], reports: Report[], radius: number): Cell[] {
  const open = reports.filter(r => r.fenced !== 'yes')
  if (!open.length) return cells
  const out = cells.map(c => ({ ...c })), count = new Map<number, { all: number; near: number; hit: boolean }>()
  for (const h of homes) {
    if (h.cell < 0) continue
    const c = count.get(h.cell) ?? { all: 0, near: 0, hit: false }
    const hit = open.some(r => Math.hypot(h.x - r.x, h.y - r.y) <= radius)
    c.all++; if (h.near || hit) c.near++; if (hit) c.hit = true
    count.set(h.cell, c)
  }
  for (const [i, c] of count) if (c.hit) { const t = out[i].near + out[i].other; out[i].near = t * c.near / c.all; out[i].other = t - out[i].near }
  for (const r of open) {
    let best = -1, d = 200
    out.forEach((c, i) => { const q = Math.hypot(c.x - r.x, c.y - r.y); if (q < d) { d = q; best = i } })
    if (best < 0) continue
    const t = out[best].near + out[best].other, gained = out[best].near - cells[best].near
    const extra = Math.min(out[best].other, Math.max(0, (r.children ?? 1) - gained))
    out[best].near += extra; out[best].other = t - out[best].near
  }
  return out
}
