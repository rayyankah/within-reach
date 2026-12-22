import { describe, expect, it } from 'vitest'
import { parseCentres, splitCsv, toCsv } from '../src/csv'
import { allowed, sameSite } from '../server/guard'

describe('centre list', () => {
  it('reads a normal file, any column order, quotes and a BOM', () => {
    const p = parseCentres('\uFEFFLat,Name,Longitude\r\n25.01,"Char, north",90.02\r\n25.02,কেন্দ্র ২,90.03\r\n')
    expect(p.problems).toEqual([]); expect(p.rows).toEqual([{ name: 'Char, north', lat: 25.01, lon: 90.02 }, { name: 'কেন্দ্র ২', lat: 25.02, lon: 90.03 }])
  })
  it('says which lines are wrong instead of guessing', () => {
    const p = parseCentres('name,lat,lon\nA,25,90\nB,,90\n,25,90\nC,abc,90\nD,95,90')
    expect(p.rows).toHaveLength(1); expect(p.problems).toEqual([{ line: 3, why: 'position' }, { line: 4, why: 'name' }, { line: 5, why: 'position' }, { line: 6, why: 'position' }])
  })
  it('refuses a file without the needed columns', () => { expect(parseCentres('a,b\n1,2').problems[0].why).toBe('columns') })
  it('writes text that reads back the same, and disarms formulas', () => {
    expect(splitCsv(toCsv([['a "b"', 'c,d', 3]]))).toEqual([['a "b"', 'c,d', '3']]); expect(toCsv([['=1+1', -5]])).toContain("'=1+1,-5")
  })
})
describe('AI endpoint guard', () => {
  it('limits one caller without blocking another, then recovers', () => {
    for (let i = 0; i < 12; i++) expect(allowed('a', 1000 + i)).toBe(true)
    expect(allowed('a', 1100)).toBe(false); expect(allowed('b', 1100)).toBe(true); expect(allowed('a', 70_000)).toBe(true)
  })
  it('accepts only its own site', () => {
    expect(sameSite('https://x.app', 'x.app')).toBe(true); expect(sameSite('https://evil.app', 'x.app')).toBe(false); expect(sameSite(undefined, 'x.app')).toBe(false)
  })
})
