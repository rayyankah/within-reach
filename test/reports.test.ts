import { describe, expect, it } from 'vitest'
import { applyReports, type Home } from '../src/reports'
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
