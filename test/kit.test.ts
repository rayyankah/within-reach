import { describe, expect, it } from 'vitest'
import { canClose, count, countLink, freshDay, kitLink, OPENS, readCount, readKit, unknown, type Child, type Day } from '../src/kit'
const child = (id: number, age: number, water = false): Child => ({ id, name: 'n' + id, age, water, adult: 'a', phone: '1' })
const kids = [child(1, 4), child(2, 2), child(3, 2, true), child(4, 3, true)]
const day = (marks: Day['marks'], left: Day['left'] = {}): Day => ({ ...freshDay('2026-12-23'), marks, left })
describe('the morning register', () => {
  it('asks first about the youngest child who lives beside water', () => {
    expect(unknown(kids, day({})).map(c => c.id)).toEqual([3, 2, 4, 1])
  })
  it('keeps a child on the list until the child is here or at home with an adult', () => {
    expect(unknown(kids, day({ 1: { s: 'here', at: 545 }, 2: { s: 'home', at: 575 }, 3: { s: 'looking', at: 580 }, 4: { s: 'coming', at: 580 } })).map(c => c.id)).toEqual([3, 4])
  })
  it('does not let the morning close while a child is missing or still in the centre', () => {
    const here = { 1: { s: 'here', at: 545 }, 2: { s: 'home', at: 575 }, 3: { s: 'here', at: 590 }, 4: { s: 'here', at: 541 } } as const
    expect(canClose(kids, day({ ...here }, { 1: 780, 3: 780 }))).toBe(false)
    expect(canClose(kids, day({ ...here }, { 1: 780, 3: 780, 4: 781 }))).toBe(true)
    expect(canClose(kids, day({ ...here, 3: { s: 'looking', at: 590 } }, { 1: 780, 4: 780 }))).toBe(false)
  })
  it('counts every child exactly once and measures how long it took to know', () => {
    const open = count('A', kids, day({ 1: { s: 'here', at: 545 }, 3: { s: 'looking', at: 580 } }), 581)
    expect([open.e, open.h, open.w, open.q, open.l, open.m]).toEqual([4, 1, 0, 2, 1, null])
    const known = count('A', kids, day({ 1: { s: 'here', at: 545 }, 2: { s: 'home', at: 575 }, 3: { s: 'here', at: OPENS + 30 + 13 }, 4: { s: 'here', at: 541 } }), 590)
    expect([known.h, known.w, known.q, known.l, known.m, known.y]).toEqual([3, 1, 0, 0, 13, [1, 2]])
  })
  it('sends numbers to the office and never a name', () => {
    const named = kids.map(k => ({ ...k, name: 'Zebedee', adult: 'Philomena', phone: '0700123456' })), c = count('A', named, day({ 1: { s: 'here', at: 545 } }), 581), link = countLink(c)
    expect(readCount('https://x/y' + link)).toEqual(c)
    const text = JSON.stringify(c) + atob(link.slice(5).replace(/-/g, '+').replace(/_/g, '/')); for (const w of ['Zebedee', 'Philomena', '0700123456']) expect(text).not.toContain(w)
  })
  it('refuses links that are broken or add up wrongly', () => {
    const c = count('A', kids, day({}), 581)
    for (const bad of ['', '#day=', '#day=@@', '#day=abcd', countLink({ ...c, h: 9 }), countLink({ ...c, d: 'today' }), countLink({ ...c, y: [3, 2] }), countLink({ ...c, e: -4 })]) expect(readCount(bad)).toBeNull()
  })
  it('opens a centre link with any script in the name, and never leads to another site', () => {
    const k = { id: 'কেন্দ্র ৩ “Tâm”', place: '?place=sherpur', where: 'Sherpur', lat: 25.02, lon: 90.01, lang: 'bn' }
    expect(readKit(kitLink(k))).toEqual(k); expect(readKit(kitLink({ ...k, place: 'https://evil.example' }))).toBeNull(); expect(readKit('#kit=zzz')).toBeNull()
  })
  it('holds for 3,000 random mornings', () => {
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, how = ['here', 'home', 'coming', 'looking'] as const
    for (let i = 0; i < 3000; i++) {
      const list = Array.from({ length: Math.ceil(r() * 25) }, (_, j) => child(j, 1 + Math.floor(r() * 4), r() < 0.4)), d = day({}); for (const c of list) { if (r() < 0.8) d.marks[c.id] = { s: how[Math.floor(r() * 4)], at: 540 + Math.floor(r() * 90) }; if (r() < 0.5) d.left[c.id] = 780 }
      const c = count('x', list, d, 600)
      expect(c.h + c.w + c.q + c.l).toBe(c.e); expect(c.m === null).toBe(unknown(list, d).length > 0); expect(readCount(countLink(c))).toEqual(c)
      if (canClose(list, d)) expect(unknown(list, d)).toHaveLength(0)
    }
  })
})
