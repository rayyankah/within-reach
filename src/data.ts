import type { Cell, Centre } from './solver'
import type { Home } from './reports'
import { place } from './places'

interface Union { name: string; ring: [number, number][]; c: [number, number] | null }
export type LngLat = [number, number]

const load = async (file: string) => {
  const r = await fetch(`/data/${place.key}/${file}.json`)
  if (!r.ok) throw new Error(`${file}: ${r.status}`)
  return r.json()
}
const [area, homeRows, ponds, corners] = await Promise.all(['area', 'homes', 'ponds', 'water-corners'].map(load))

const [lon0, lat0]: LngLat = area.origin
export const toLngLat = (x: number, y: number): LngLat => [lon0 + x / area.kx, lat0 + y / area.ky]
export const toXY = (lon: number, lat: number) => ({ x: (lon - lon0) * area.kx, y: (lat - lat0) * area.ky })

export const unions: Union[] = area.unions
export const nearMetres: number = area.nearMetres
export const waterCorners: [LngLat, LngLat, LngLat, LngLat] = corners
export const drawnPonds: LngLat[][] = ponds
export const homePoints: LngLat[] = homeRows.map((h: number[]) => [h[0], h[1]])
export const homes: Home[] = homeRows.map((h: number[]) => ({ ...toXY(h[0], h[1]), cell: h[2], near: !!h[3] }))
export const cells: Cell[] = area.cells.map((c: number[]) => ({ x: c[0], y: c[1], near: c[2], other: c[3] }))
export const demoCentres: Centre[] = area.centres.map((c: { id: string; x: number; y: number; u: number }) => ({ id: c.id, x: c.x, y: c.y, area: unions[c.u].name }))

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
