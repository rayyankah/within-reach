import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PLACES } from '../src/places'
const d = JSON.parse(fs.readFileSync('public/data/sherpur/area.json', 'utf8')), homes = JSON.parse(fs.readFileSync('public/data/sherpur/homes.json', 'utf8'))
// Added after a missing source file silently left the western unions without homes or centres.
describe('Sherpur Sadar data', () => {
  it('has homes and simulated centres in all 14 rural unions', () => {
    const homesIn = new Array(d.unions.length).fill(0), centresIn = new Array(d.unions.length).fill(0)
    for (const h of homes) if (h[2] >= 0) homesIn[d.cells[h[2]][4]]++
    for (const c of d.centres) centresIn[c.u]++
    d.unions.forEach((u: any, i: number) => { expect(homesIn[i], u.name + ' homes').toBeGreaterThan(300); if (u.name !== 'Sherpur Paurashava') expect(centresIn[i], u.name + ' centres').toBeGreaterThan(2) })
  })
  it('has 178 centres and a child total within 15% of the 2022 census estimate', () => {
    expect(d.centres).toHaveLength(178)
    const n = d.cells.reduce((s: number, c: number[]) => s + c[2] + c[3], 0)
    expect(Math.abs(n / 44974 - 1)).toBeLessThan(0.15)
  })
})

// Every place on the opening globe must have a complete set of files that agree with each other.
describe.each(PLACES.map(p => p.key))('%s files', key => {
  const read = (f: string) => JSON.parse(fs.readFileSync(`public/data/${key}/${f}.json`, 'utf8'))
  it('has homes, children, sites and a water picture that fit together', () => {
    const a = read('area'), list = read('homes'), place = PLACES.find(p => p.key === key)!
    expect(list.length).toBeGreaterThan(5000); expect(a.centres.length).toBeGreaterThan(60)
    expect(new Set(a.centres.map((c: any) => c.id)).size).toBe(a.centres.length)
    for (const c of a.centres) expect(a.unions[c.u], c.id).toBeDefined()
    for (const c of a.cells) { expect(c[2]).toBeGreaterThanOrEqual(0); expect(c[3]).toBeGreaterThanOrEqual(0) }
    expect(Math.max(...list.map((h: number[]) => h[2]))).toBeLessThan(a.cells.length)
    expect(Math.abs(a.origin[0] - place.lon)).toBeLessThan(0.5); expect(Math.abs(a.origin[1] - place.lat)).toBeLessThan(0.5)
    expect(read('water-corners')).toHaveLength(4); expect(fs.statSync(`public/data/${key}/water.png`).size).toBeGreaterThan(500)
    expect(a.satelliteDates).toHaveLength(4)
  })
})
