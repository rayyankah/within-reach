import { describe, expect, it } from 'vitest'
import { distances } from '../src/distance'
import { applyReports, highWater, type Home } from '../src/reports'
import { clean } from '../server/extract'
const cells = [{ x: 0, y: 0, near: 0, other: 20 }]
const homes: Home[] = [{ x: 0, y: 0, cell: 0, near: false }, { x: 90, y: 0, cell: 0, near: false }]
describe('reports', () => {
  it('moves the share of children whose homes are near the reported water', () => {
    const [c] = applyReports(cells, homes, [{ x: 10, y: 0, fenced: 'no', children: null }], 50)
    expect(c.near).toBe(10); expect(c.near + c.other).toBe(20)
  })
  it('uses the stated number of children when it is higher', () => {
    expect(applyReports(cells, homes, [{ x: 10, y: 0, fenced: 'no', children: 14 }], 50)[0].near).toBe(14)
  })
  it('never moves more children than live there', () => {
    expect(applyReports(cells, homes, [{ x: 10, y: 0, fenced: 'no', children: 99 }], 50)[0]).toMatchObject({ near: 20, other: 0 })
  })
  it('does not raise priority for well-fenced water, or change the input', () => {
    expect(applyReports(cells, homes, [{ x: 10, y: 0, fenced: 'yes', children: 5 }], 50)).toEqual(cells)
    expect(cells[0].near).toBe(0)
  })
  it('rejects impossible values from the AI', () => {
    const h: any = clean({ distance_m: -4, children_nearby: 5000, fenced: 'maybe' } as any)
    expect([h.distance_m, h.children_nearby, h.fenced]).toEqual([null, null, 'unknown'])
    const steps: any = clean({ distance_m: 11.25, summary_en: 'There is a ditch about 11.25 metres from the home.' } as any); expect([steps.distance_m, steps.summary_en]).toEqual([11, 'There is a ditch about 11 metres from the home.'])
  })
})

describe('high water', () => {
  const cells = [{ x: 0, y: 0, near: 1, other: 3 }, { x: 200, y: 0, near: 0, other: 5 }]
  const homes = [{ x: 0, y: 0, cell: 0, near: true }, ...[1, 2, 3].map(i => ({ x: i, y: 0, cell: 0, near: false })), { x: 200, y: 0, cell: 1, near: false }], away = [10, 60, 90, 400, 300]
  it('moves the children of homes that the wider water reaches, and nobody else', () => {
    const { cells: now, homes: h } = highWater(cells, homes, away, 100)
    expect(now[0]).toMatchObject({ near: 3, other: 1 }); expect(now[1]).toEqual(cells[1]); expect(h.map(x => x.near)).toEqual([true, true, true, false, false])
  })
  it('never loses a child, and more water never means fewer children beside it', () => {
    let last = 0
    for (let m = 0; m <= 500; m += 25) { const { cells: now } = highWater(cells, homes, away, m), near = now.reduce((n, c) => n + c.near, 0); expect(near).toBeGreaterThanOrEqual(last); expect(now.reduce((n, c) => n + c.near + c.other, 0)).toBeCloseTo(9); last = near }
    expect(last).toBeCloseTo(9)
  })
  it('measures distance to water exactly', () => {
    const w = 23, h = 17, wet = new Uint8Array(w * h); for (const i of [40, 41, 200, 333]) wet[i] = 1
    const d = distances(wet, w, h)
    for (let i = 0; i < w * h; i++) { let best = 1e9; wet.forEach((v, j) => { if (v) best = Math.min(best, Math.hypot((i % w) - (j % w), Math.floor(i / w) - Math.floor(j / w))) }); expect(d[i]).toBeCloseTo(best, 3) }
  })
})
