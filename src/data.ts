import type { Cell, Centre } from './solver'
import type { Home } from './reports'
import { browserPaint, browserSatellite, build, type Bundle } from './live'
import { place, progress } from './places'
import { recall, remember } from './store'

interface Union { name: string; ring: [number, number][]; c: [number, number] | null }
export type LngLat = [number, number]

const load = async (file: string) => {
  const r = await fetch(`/data/${place.key}/${file}.json`)
  if (!r.ok) throw new Error(`${file}: ${r.status}`)
  return r.json()
}
const SAVED = { key: 'live/-0.103,34.754' }
async function bundle(): Promise<Bundle> {
  if (!place.live) {
    const [area, homes, ponds, corners] = await Promise.all(['area', 'homes', 'ponds', 'water-corners'].map(load))
    return { area, homes, ponds, corners, water: `/data/${place.key}/water.png` }
  }
  const saved = async () => { const r = await fetch('/data/saved/kisumu.json'); if (!r.ok) throw new Error(`saved map: ${r.status}`); return (await r.json()) as Bundle }
  if (place.kept) { const b = await saved(); return { ...b, notes: { ...b.notes!, saved: 'kept' } } }
  const kept = await recall<Bundle>(place.key); if (kept) return kept // built before on this device
  try { const made = await build(place.lon, place.lat, progress.run, browserSatellite, browserPaint); void remember(place.key, made); return made }
  catch (e) { // the map service is down: one town is kept here, exactly as the app built it
    if (place.key !== SAVED.key || /few-homes/.test(String(e))) throw e
    const b = await saved(); return { ...b, notes: { ...b.notes!, saved: 'down' } }
  }
}
const { area, homes: homeRows, ponds, corners, water, notes } = await bundle()
export const waterPicture = water
export const buildNotes = notes ?? null

const [lon0, lat0]: LngLat = area.origin
export const toLngLat = (x: number, y: number): LngLat => [lon0 + x / area.kx, lat0 + y / area.ky]
export const toXY = (lon: number, lat: number) => ({ x: (lon - lon0) * area.kx, y: (lat - lat0) * area.ky })

export const unions: Union[] = area.unions.map((u: Union) => ({ ...u, name: u.name[0].toUpperCase() + u.name.slice(1) })) // a part with no named village is called South-west
export const nearMetres: number = area.nearMetres
export const waterCorners = corners as [LngLat, LngLat, LngLat, LngLat]
export const drawnPonds: LngLat[][] = ponds
export const homePoints: LngLat[] = homeRows.map(h => [h[0], h[1]])
export const homes: Home[] = homeRows.map(h => ({ ...toXY(h[0], h[1]), cell: h[2], near: !!h[3] }))
export const cells: Cell[] = area.cells.map(c => ({ x: c[0], y: c[1], near: c[2], other: c[3] }))
export const demoCentres: Centre[] = area.centres.map(c => ({ id: c.id.replace(/\s*[.,;]+$/, ''), x: c.x, y: c.y, area: unions[c.u].name, kind: c.kind }))

/** Name of the local area that contains a point, or null outside the district. */
export function unionAt(lon: number, lat: number): string | null {
  for (const u of unions) {
    let inside = false
    for (let i = 0, j = u.ring.length - 1; i < u.ring.length; j = i++) {
      const [ax, ay] = u.ring[i], [bx, by] = u.ring[j]
      if ((ay > lat) !== (by > lat) && lon < ((bx - ax) * (lat - ay)) / (by - ay) + ax) inside = !inside
    }
    if (inside) return u.name
  }
  return null
}
