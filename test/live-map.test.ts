import { describe, expect, it } from 'vitest'
import { cleanSteps, type Asked, type Question } from '../server/ask'
import { BACKUP, MODEL, withBackup } from '../server/gemini'
import { cleanLook, SEEN } from '../server/look'
import { ADVICE } from '../src/advice'
import { fromLink, toLink } from '../src/link'
import { assign, buildProblem, DEFAULTS, rng, solve } from '../src/solver'

const q: Question = { question: 'x', place: 'P', k: 5, max: 30, open: ['Amara 1'], waiting: ['Baki 2'] }
const steps = (s: unknown[], reply: string | null = null) => cleanSteps({ steps: s, reply } as Asked, q)

describe('questions', () => {
  it('keeps real sites, whatever the capitals, and drops invented ones', () => {
    expect(steps([{ do: 'why_site', site: ' baki 2' }, { do: 'always_open', site: 'Nowhere 9' }]).steps).toEqual([{ do: 'why_site', site: 'Baki 2' }])
  })
  it('refuses unknown steps and budgets that cannot exist', () => {
    expect(steps([{ do: 'delete_all' }, { do: 'set_sites', number: 0 }, { do: 'set_sites', number: 2.5 }, { do: 'compare', numbers: [10, 10, 99] }]).steps).toEqual([])
    expect(steps([{ do: 'set_sites', number: 500 }]).steps).toEqual([{ do: 'set_sites', number: 30 }])
    expect(steps([{ do: 'compare', numbers: [20, 10] }]).steps).toEqual([{ do: 'compare', numbers: [10, 20] }])
  })
  it('never shows a sentence with a number in it, because the AI may not state results', () => {
    expect(steps([], 'This saves 40 children.').reply).toBeNull()
    expect(steps([], 'I can help with this plan.').reply).toBe('I can help with this plan.')
  })
})

describe('a busy AI service', () => {
  const says = (...answers: string[]) => { const used: string[] = []; return { used, run: async (m: string) => { used.push(m); const a = answers[used.length - 1]; if (a !== 'ok') throw new Error(a); return a } } }
  it('tries the backup, then the first model again', async () => {
    const q = says('AI service error 503', 'AI service error 503', 'ok')
    expect((await withBackup(q.run, 0)).model).toBe(MODEL); expect(q.used).toEqual([MODEL, BACKUP, MODEL])
  })
  it('ends with a sentence a person can use, not a code', async () => {
    const q = says('AI service error 503', 'AI service error 500', 'AI service error 503')
    await expect(withBackup(q.run, 0)).rejects.toThrow(/busy right now/); expect(q.used.length).toBe(3)
  })
  it('starts the backup when the first model is silent, and uses the first good answer', async () => {
    const used: string[] = [], run = (m: string) => { used.push(m); return m === MODEL ? new Promise<string>(() => {}) : Promise.resolve('ok') }
    expect(await withBackup(run, 0, 10)).toEqual({ out: 'ok', model: BACKUP }); expect(used).toEqual([MODEL, BACKUP])
  })
  it('still uses the slow first model when the backup fails', async () => {
    const run = (m: string) => new Promise<string>((ok, no) => (m === MODEL ? setTimeout(() => ok('late'), 40) : no(new Error('AI service error 503'))))
    expect(await withBackup(run, 0, 10)).toEqual({ out: 'late', model: MODEL })
  })
  it('says that it is busy when the slow model and the backup both fail', async () => {
    const run = (m: string) => new Promise<string>((_, no) => setTimeout(() => no(new Error(m === MODEL ? 'timeout' : 'AI service error 503')), 30))
    await expect(withBackup(run, 0, 10)).rejects.toThrow(/busy right now/)
  })
  it('does not start the backup when the first model answers in time', async () => { const q = says('ok'); await withBackup(q.run, 0, 10); await new Promise(r => setTimeout(r, 25)); expect(q.used).toEqual([MODEL]) })
  it('does not retry a request that is wrong', async () => { const q = says('AI service error 400'); await expect(withBackup(q.run, 0)).rejects.toThrow('400'); expect(q.used.length).toBe(1) })
})

describe('photos', () => {
  const spot = (box: unknown, extra = {}) => ({ kind: 'pond', what: 'left', box, barrier: 'no', ...extra })
  const clean = (spots: unknown[]) => cleanLook({ usable: true, scene: 's', spots } as never).spots
  it('keeps boxes inside the picture and drops broken ones', () => {
    expect(clean([spot([-50, 10, 1400, 500])])[0].box).toEqual([0, 10, 1000, 500])
    expect(clean([spot([1, 2, 3]), spot(['a', 0, 5, 5]), spot([10, 10, 11, 900]), spot(null)])).toEqual([])
  })
  it('treats anything but a clear yes or no as unclear', () => { expect(clean([spot([0, 0, 500, 500], { barrier: 'probably' })])[0].barrier).toBe('unclear') })
  it('has written advice for every kind of water', () => { for (const k of SEEN) expect(ADVICE[k].length).toBeGreaterThan(20) })
})

describe('plan link', () => {
  const s = { k: 12, fair: false, kids: 5200, must: ['Thị trấn 1'], never: ['b'], reports: [{ id: 9, x: 120.4, y: -33, fenced: 'no' as const, children: 3, kind: 'ditch', note: 'Rahima’s yard', example: false }] }
  it('brings the plan back, but never carries the note', () => {
    const back = fromLink(toLink(s))
    expect(back).toMatchObject({ k: 12, fair: false, must: ['Thị trấn 1'], never: ['b'] })
    expect(back.reports![0]).toMatchObject({ x: 120, y: -33, fenced: 'no', children: 3, kind: 'ditch', note: '' })
  })
  it('ignores a damaged or hostile link', () => {
    const link = (v: unknown) => '#plan=' + btoa(JSON.stringify(v)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
    expect(fromLink('')).toEqual({}); expect(fromLink('#plan=%%%')).toEqual({}); expect(fromLink('#plan=abcd')).toEqual({})
    expect(fromLink(link({ k: 1e9, m: [1, {}], r: [['x', 0], [1, 2, 'n', -4, { a: 1 }]] }))).toMatchObject({ k: 60, must: [], reports: [{ x: 1, y: 2, children: null, kind: null }] })
  })
})

describe('morning lights', () => {
  it('hands out exactly the places in the plan, centre by centre', () => {
    const r = rng(3), cells = Array.from({ length: 60 }, () => ({ x: r() * 1500, y: r() * 1500, near: r() * 5, other: r() * 6 }))
    const p = buildProblem(cells, Array.from({ length: 10 }, (_, i) => ({ id: 'c' + i, x: r() * 1500, y: r() * 1500, area: 'u' })), { ...DEFAULTS, k: 4 })
    const plan = solve(p), sum = (f: typeof plan.flows) => f.reduce((t, x) => t + x.n, 0)
    expect(sum(plan.flows)).toBeCloseTo(plan.places, 6); expect(sum(plan.flows.filter(f => f.near))).toBeCloseTo(plan.near, 6)
    plan.perCentre.forEach((c, slot) => expect(sum(plan.flows.filter(f => f.slot === slot))).toBeCloseTo(c.places, 6))
    expect(assign(p, []).flows).toEqual([])
  })
})
