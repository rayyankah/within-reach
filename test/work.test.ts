import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.hoisted(() => { const m = new Map<string, string>(); Object.assign(globalThis, { localStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }) })
vi.mock('../src/state', () => ({ state: { work: {} }, save: () => {}, centres: () => [], result: null }))
vi.mock('../src/ui', () => ({})); vi.mock('../src/ama', () => ({})); vi.mock('../src/message', () => ({})); vi.mock('../src/places', () => ({ place: {} }))
import { addTask, change, CHECKS, isReady, steps, workOf } from '../src/work'
import { state } from '../src/state'
import { addUp, sampleMonth, TARGET } from '../src/results'
const all = CHECKS.flatMap(([, l]) => [...l]) as any[]
describe('getting a centre ready', () => {
  beforeEach(() => { state.work = {} })
  it('is ready only when every step and every danger from the photo is dealt with', () => {
    change('A', w => { w.done = all.slice(1) }); expect(isReady(workOf('A'))).toBe(false)
    change('A', w => { w.done = all }); expect(isReady(workOf('A'))).toBe(true)
    addTask('A', 'Cover the bucket'); expect(isReady(workOf('A'))).toBe(false); expect(steps(workOf('A'))).toEqual({ done: all.length, of: all.length + 1 })
  })
  it('closes an open centre again when a new danger is found, and lists each danger once', () => {
    change('A', w => { w.done = all; w.open = true }); expect(workOf('A').open).toBe(true)
    addTask('A', 'Fence the ditch'); addTask('A', 'Fence the ditch'); expect(workOf('A').open).toBe(false); expect(workOf('A').tasks).toHaveLength(1)
  })
})
describe('the monthly report', () => {
  const c = (id: string, d: string, e: number, h: number, y: [number, number], m: number | null, q = 0) => ({ c: id, d, t: 780, e, h, w: e - h - q, q, l: 0, y, m })
  it('adds up attendance by child, by age and by day, and puts the weakest centre first', () => {
    const m = addUp([c('A', '2026-12-01', 20, 18, [4, 6], 5), c('B', '2026-12-01', 10, 5, [1, 4], 9), c('A', '2026-12-02', 20, 16, [4, 6], 7)], new Map([['A', 100], ['B', 300]]))
    expect(m.rate).toBeCloseTo(39 / 50); expect(m.young).toBeCloseTo(9 / 16); expect(m.older).toBeCloseTo(30 / 34); expect(m.checks).toBe(11); expect(m.minutes).toBe(7)
    expect(m.rows.map(r => r.id)).toEqual(['B', 'A']); expect(m.daily.map(d => +d.rate.toFixed(3))).toEqual([0.767, 0.8])
  })
  it('survives an empty month', () => { const m = addUp([], new Map()); expect([m.rate, m.checks, m.rows.length]).toEqual([0, 0, 0]) })
  it('makes example mornings that add up, are marked as made up, and never fall on the rest day', () => {
    const l = sampleMonth({ perCentre: [{ id: 'A', places: 25, near: 9, meanWalk: 100 }, { id: 'B', places: 25, near: 3, meanWalk: 420 }] } as any)
    expect(l).toHaveLength(48); for (const x of l) { expect(x.h + x.w).toBe(x.e); expect(x.sample).toBe(true); expect(new Date(x.d + 'T12:00').getDay()).not.toBe(5) }
    expect(addUp(l, new Map()).rows[0].id).toBe('B'); expect(TARGET).toBe(0.8)
  })
})
