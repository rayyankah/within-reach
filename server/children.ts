// Children under five in small squares, read from the High Resolution Settlement Layer (Meta and CIESIN, Columbia University, CC BY 4.0).
// The files are large and do not allow direct reading from a web page, so this function reads only the window that is needed.
import { fromUrl } from 'geotiff'
import { TILES } from './child-tiles.js'

const FILES = 'https://dataforgood-fb-data.s3.amazonaws.com/hrsl-cogs/hrsl_children_under_five', STEP = 1 / 3600, GROUP = 3 // 30 m squares, added up to 90 m
export interface Window { west: number; south: number; east: number; north: number }
export function fileFor(lon: number, lat: number): string | null {
  const a = Math.floor(lat / 10) * 10, b = Math.floor(lon / 10) * 10, v = TILES[`${a},${b}`]; if (!v) return null
  const [dir, version] = v.split('/'); return `${FILES}/${dir}/cog_globallat_${a}_lon_${b}_children_under_five-${version}.tif`
}
export async function children(b: Window) {
  const v = [b?.west, b?.south, b?.east, b?.north].map(Number), [west, south, east, north] = v
  if (v.some(n => !Number.isFinite(n)) || west >= east || south >= north || east - west > 0.25 || north - south > 0.25 || Math.abs(north) > 72 || Math.abs(west) > 180) throw new Error('That is not a small area on the map')
  const w = Math.ceil((east - west) / STEP / GROUP), h = Math.ceil((north - south) / STEP / GROUP), kids = new Float64Array(w * h)
  const files = [...new Set([[west, south], [east, south], [west, north], [east, north]].map(([x, y]) => fileFor(x, y)))]
  if (files.every(f => !f)) return { w, h, kids: [] as number[], total: 0 } // this country is not in the dataset
  await Promise.all(files.filter(f => f !== null).map(async f => {
    const img = await (await fromUrl(f, {}, AbortSignal.timeout(20_000))).getImage(), [x0, , , y1] = img.getBoundingBox()
    const left = Math.max(0, Math.round((west - x0) / STEP)), right = Math.min(36_000, Math.round((east - x0) / STEP)), top = Math.max(0, Math.round((y1 - north) / STEP)), bottom = Math.min(36_000 + 15, Math.round((y1 - south) / STEP)); if (left >= right || top >= bottom) return
    const [band] = await img.readRasters({ window: [left, top, right, bottom], signal: AbortSignal.timeout(20_000) }) as unknown as [ArrayLike<number>], n = right - left
    for (let i = 0; i < band.length; i++) { const k = band[i]; if (!(k > 0 && k < 1e4)) continue
      const lon = x0 + (left + (i % n) + 0.5) * STEP, lat = y1 - (top + Math.floor(i / n) + 0.5) * STEP, x = Math.floor((lon - west) / STEP / GROUP), y = Math.floor((north - lat) / STEP / GROUP)
      if (x >= 0 && y >= 0 && x < w && y < h) kids[y * w + x] += k }
  }))
  return { w, h, kids: Array.from(kids, k => Math.round(k * 100) / 100), total: Math.round(kids.reduce((a, k) => a + k, 0)) }
}
