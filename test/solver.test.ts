import { describe, expect, it } from 'vitest'
import { areaLimit, assign, buildProblem, busiestFirst, centresFor, DEFAULTS, evenSpread, rng, scorer, sensitivity, solve, type Cell, type Centre } from '../src/solver'

function random(seed: number, nCells = 40, nCentres = 9, k = 3, extra = {}) {
  const r = rng(seed)
  const cells: Cell[] = Array.from({ length: nCells }, () => ({ x: r() * 1500, y: r() * 1500, near: r() < 0.3 ? r() * 8 : 0, other: r() * 8 }))
  const centres: Centre[] = Array.from({ length: nCentres }, (_, i) => ({ id: 'c' + i, x: r() * 1500, y: r() * 1500, area: 'u' + (i % 3) }))
  return buildProblem(cells, centres, { ...DEFAULTS, k, ...extra })
}
function* subsets(n: number, k: number, from = 0): Generator<number[]> {
  if (k === 0) { yield []; return }
  for (let i = from; i <= n - k; i++) for (const s of subsets(n, k - 1, i + 1)) yield [i, ...s]
}

describe('solver', () => {
  it('puts a child beside water ahead of others when places are short', () => {
    const p = buildProblem([{ x: 0, y: 0, near: 0, other: 40 }, { x: 100, y: 0, near: 20, other: 0 }], [{ id: 'a', x: 0, y: 0, area: 'u' }], { ...DEFAULTS, k: 1 })
    const plan = solve(p)
    expect(plan.near).toBe(20); expect(plan.places).toBe(25)
  })
  it('says how many centres reach a goal, and that many really do', () => {
    for (let s = 1; s <= 20; s++) {
      const p = random(s, 60, 12), most = centresFor(p, Infinity, 12, Infinity), goal = most.near * 0.6, need = centresFor(p, goal, 12, Infinity)
      expect(need.near).toBeGreaterThanOrEqual(goal - 1e-6); expect(need.chosen.length).toBeLessThanOrEqual(most.chosen.length)
      let best = 0; for (const c of subsets(12, Math.min(3, need.chosen.length - 1))) best = Math.max(best, assign(p, c).near)
      if (need.chosen.length > 4) expect(best).toBeLessThan(goal + 1e-6) // three centres could not have done it
    }
  })
  it('never overfills a centre, counts a child twice, or exceeds the walk limit', () => {
    for (let s = 1; s <= 30; s++) {
      const p = random(s), plan = solve(p)
      for (const c of plan.perCentre) { expect(c.places).toBeLessThanOrEqual(25 + 1e-6); expect(c.meanWalk).toBeLessThanOrEqual(500) }
      expect(plan.places).toBeLessThanOrEqual(p.cells.reduce((t, c) => t + c.near + c.other, 0) + 1e-6)
      expect(new Set(plan.chosen).size).toBe(plan.chosen.length)
    }
  })
  it('is within 2% of trying every combination on 60 small cases', () => {
    let worst = 1
    for (let s = 1; s <= 60; s++) {
      const p = random(s)
      let best = 0
      for (const sub of subsets(9, 3)) best = Math.max(best, assign(p, sub).value)
      worst = Math.min(worst, solve(p).value / best)
    }
    expect(worst).toBeGreaterThan(0.98)
  })
  it('scores clusters exactly as the full hand-out does', () => {
    for (let s = 1; s <= 20; s++) {
      const p = random(s, 60, 12, 4), score = scorer(p), r = rng(s)
      const set = [...new Set(Array.from({ length: 5 }, () => Math.floor(r() * 12)))]
      expect(score(set)).toBeCloseTo(assign(p, set).value, 6)
    }
  })
  it('respects the limit per union', () => {
    const p = random(5, 40, 9, 3, { areaCap: 1 }), plan = solve(p)
    expect(new Set(plan.chosen.map(c => p.centres[c].area)).size).toBe(3)
  })
  it('changes the plan when a caregiver reports water beside homes', () => {
    const centres = [{ id: 'west', x: 0, y: 0, area: 'u' }, { id: 'east', x: 3000, y: 0, area: 'u' }]
    const before = solve(buildProblem([{ x: 0, y: 0, near: 0, other: 30 }, { x: 3050, y: 0, near: 0, other: 30 }], centres, { ...DEFAULTS, k: 1 }))
    const after = solve(buildProblem([{ x: 0, y: 0, near: 0, other: 30 }, { x: 3050, y: 0, near: 12, other: 18 }], centres, { ...DEFAULTS, k: 1 }))
    expect(before.perCentre[0].id).toBe('west'); expect(after.perCentre[0].id).toBe('east')
  })
  it('gives the same answer every time, and at least matches both baselines', () => {
    for (let s = 1; s <= 20; s++) {
      const p = random(s, 80, 20, 5), plan = solve(p)
      expect(solve(p).chosen).toEqual(plan.chosen)
      expect(plan.value).toBeGreaterThanOrEqual(busiestFirst(p).value - 1e-6)
      expect(plan.value).toBeGreaterThanOrEqual(evenSpread(p, s).value - 1e-6)
    }
  })
  it('always opens what the officer requires and never what they rule out', () => {
    for (let s = 1; s <= 20; s++) {
      const p = random(s, 60, 15, 5, { must: [3, 7], never: [1, 2, 7] }), c = solve(p).chosen
      expect(c).toContain(3); expect(c).not.toContain(1); expect(c).not.toContain(2); expect(c).not.toContain(7); expect(c).toHaveLength(5)
    }
  })
  it('gives the same plan when scores are reused for a new budget', () => {
    const p = random(4, 80, 20, 3); solve(p); p.opt.k = 8
    expect(solve(p).value).toBeCloseTo(solve(random(4, 80, 20, 8)).value, 6)
  })
  it('counts in how many of nine versions each centre opens', () => {
    const p = random(6, 60, 12, 4), n = sensitivity(p.cells, p.centres, p.opt)
    expect(n.reduce((a, b) => a + b, 0)).toBe(36); expect(Math.max(...n)).toBeLessThanOrEqual(9)
  })
})

describe('area limit', () => {
  it('always leaves room to spend the whole budget', () => {
    for (let k = 1; k <= 60; k++) for (let a = 1; a <= 30; a++) expect(areaLimit(k, a) * a, `${k} sites, ${a} areas`).toBeGreaterThanOrEqual(k)
    expect(areaLimit(20, 14)).toBe(3)
  })
})
