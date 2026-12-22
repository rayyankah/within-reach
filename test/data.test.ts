import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
const d = JSON.parse(fs.readFileSync('public/data/sherpur.json', 'utf8')), homes = JSON.parse(fs.readFileSync('public/data/homes.json', 'utf8'))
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
