import { afterEach, describe, expect, it, vi } from 'vitest'
import { meteo, search, type Found } from '../src/live'

const at = (name: string, country: string, admin1 = '', latitude = 1, longitude = 2) => ({ name, country, admin1, latitude, longitude, feature_code: 'PPL' })
const says = (results: unknown[]) => vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ results }) }))
afterEach(() => { vi.unstubAllGlobals() })
const town: Found = { name: 'Kisumu', region: '', country: 'Kenya', lat: 0, lon: 34 }, down = async () => { throw new Error('down') }

describe('looking for a town', () => {
  it('asks the second service when the first one is down or knows nothing', async () => {
    expect(await search('Kisumu', [down, async () => [town]])).toEqual([town]); expect(await search('Kisumu', [async () => [], async () => [town]])).toEqual([town])
  })
  it('says that nothing was found when one service answered, and fails only when both are down', async () => {
    expect(await search('asdf', [async () => [], down])).toEqual([]); await expect(search('Kisumu', [down, down])).rejects.toThrow()
  })
  it('understands a country after a comma', async () => {
    says([at('Butterworth', 'Malaysia', 'Penang'), at('Butterworth', 'South Africa', 'Eastern Cape')]); expect((await meteo('Butterworth, South Africa')).map(f => f.country)).toEqual(['South Africa'])
  })
  it('gives everyone the same map of a town whose numbers are published', async () => {
    says([at('Kisumu', 'Kenya', 'Kisumu County', -0.10221, 34.76171)]); expect((await meteo('Kisumu'))[0]).toMatchObject({ lat: -0.1029, lon: 34.7542 })
  })
})
