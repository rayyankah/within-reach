// Tomorrow's rain from Open-Meteo. In a 2026 study in southern Bangladesh, rain, floods and storms made the way to the centres unsafe and closed them.
import { place } from './places'
export interface Tomorrow { rain: number; chance: number; storm: boolean; hot: number }
let kept: Tomorrow | null = null
export async function tomorrow(): Promise<Tomorrow> {
  if (kept) return kept
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${new URLSearchParams({ latitude: place.lat.toFixed(2), longitude: place.lon.toFixed(2), daily: 'precipitation_sum,precipitation_probability_max,weather_code,temperature_2m_max', forecast_days: '2', timezone: 'auto' })}`, { signal: AbortSignal.timeout(12_000) })
  if (!r.ok) throw new Error(`weather ${r.status}`)
  const d = (await r.json()).daily
  return (kept = { rain: d.precipitation_sum[1] ?? 0, chance: d.precipitation_probability_max[1] ?? 0, storm: (d.weather_code[1] ?? 0) >= 95, hot: d.temperature_2m_max[1] ?? 0 })
}
export const isRisky = (t: Tomorrow, limit: number) => t.rain >= limit || t.storm
