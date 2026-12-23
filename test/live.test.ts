import { describe, expect, it } from 'vitest'
import { boxAround, kidsPerHome, kindOf, pool, tidySites } from '../src/live'
import { livePlace, placeFrom, placeQuery, PLACES } from '../src/places'
describe('building a map anywhere', () => {
  it('puts the place inside its box, on both sides of the equator and of Greenwich', () => {
    for (const [lon, lat] of [[34.75, -0.1], [-74.1, 4.6], [105.5, 10.8], [-0.01, 51.4], [178.4, -18.1]]) { const b = boxAround(lon, lat, 4); expect(b.west < lon && lon < b.east && b.south < lat && lat < b.north).toBe(true) }
  })
  it('hands out the children without losing or inventing any', () => {
    const box = boxAround(34.75, -0.1, 4), r = (a: number, b: number, i: number) => a + (b - a) * (((i * 7919) % 1000) / 1000), homes = Array.from({ length: 500 }, (_, i) => [r(box.west, box.east, i), r(box.south, box.north, i * 3 + 1)] as [number, number])
    const kids = kidsPerHome(homes, box, { w: 1, h: 1, people: new Float32Array([4000]), share: 0.1 }), total = kids.reduce((a, b) => a + b, 0)
    expect(total).toBeGreaterThan(399); expect(total).toBeLessThan(401); expect(Math.min(...kids)).toBeGreaterThanOrEqual(0)
  })
  it('knows which buildings could lend a room', () => { expect(kindOf('elementary_school')).toBe('school'); expect(kindOf('bar')).toBeNull(); expect(kindOf('casino')).toBeNull() })
  it('keeps one of two sites that stand on the same spot, and no more than asked for', () => {
    const site = (name: string, lon: number) => ({ name, at: [lon, 0] as [number, number], kind: 'school', rank: 1 }), d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 111_320
    expect(tidySites([site('A', 0), site('B', 0.00001), site('C', 0.02)], d, 10).length).toBe(2); expect(tidySites(Array.from({ length: 30 }, (_, i) => site('s' + i, i * 0.02)), d, 12).length).toBe(12)
  })
  it('runs every job even when there are more jobs than lanes', async () => { const seen: number[] = []; await pool(Array.from({ length: 23 }, (_, i) => async () => i), 4, r => { seen.push(r) }); expect(seen.sort((a, b) => a - b)).toEqual(Array.from({ length: 23 }, (_, i) => i)) })
})
describe('links to a place', () => {
  it('bring back the same place, and refuse nonsense', () => {
    const p = livePlace('Bến Tre & “Xã”', 'Việt Nam', 10.2433, 106.3751), q = placeFrom(placeQuery(p))!
    expect([q.name, q.country, q.lat, q.lon, q.live]).toEqual([p.name, p.country, 10.2433, 106.3751, true]); expect(placeFrom('?place=sherpur')).toBe(PLACES.find(x => x.key === 'sherpur'))
    for (const bad of ['', '?place=nowhere', '?at=1', '?at=99,999', '?at=a,b']) expect(placeFrom(bad)).toBeNull()
  })
})
