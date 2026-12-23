// Build the planning map for any place on earth, in the browser, from open data.
// Homes, water, schools and halls: Overture Maps tiles. Children: WorldPop. Satellite water: JRC Global Surface Water.
// The result has the same shape as the prepared files in public/data, so everything after this step is shared.
import { VectorTile, type VectorTileFeature } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import { PMTiles } from 'pmtiles'
import { sameCentre } from './places'

export type Ring = [number, number][]
export interface Bundle {
  area: { origin: [number, number]; kx: number; ky: number; nearMetres: number; unions: { name: string; ring: Ring; c: [number, number] | null }[]; cells: number[][]; centres: { id: string; x: number; y: number; u: number; kind?: string }[] }
  homes: number[][]; ponds: Ring[]; corners: Ring; water: string
  notes?: { homes: number; children: number; guessed: boolean; low: boolean; from: 'hrsl' | 'worldpop' | 'guess'; real: number; yards: number; satellite: boolean; saved?: string }
}
export type Stage = 'homes' | 'water' | 'children' | 'sites'
export interface Box { x0: number; y0: number; n: number; west: number; east: number; north: number; south: number } // n x n tiles at zoom 14

const TILES = 'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles', POP = 'https://worldpop.arcgis.com/arcgis/rest/services'
const Z = 14, NEAR = 50, ENOUGH = 45_000 // homes; past this a wider box would only slow the plan down
const lonOf = (x: number, z = Z) => (x / 2 ** z) * 360 - 180
const latOf = (y: number, z = Z) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI
const xOf = (lon: number, z = Z) => ((lon + 180) / 360) * 2 ** z
const yOf = (lat: number, z = Z) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z

export function boxAround(lon: number, lat: number, n: number): Box {
  const x0 = Math.floor(xOf(lon) - (n - 1) / 2), y0 = Math.floor(yOf(lat) - (n - 1) / 2)
  return { x0, y0, n, west: lonOf(x0), east: lonOf(x0 + n), north: latOf(y0), south: latOf(y0 + n) }
}

interface Shape { type: 1 | 2 | 3; rings: Ring[]; p: Record<string, any>; inTile: boolean }
const archives = new Map<string, PMTiles>()
/** Overture keeps only its two newest releases online. If the one this app was tested with is gone, use the newest. */
export const release = { name: '2026-12-16.0' }
let newest: Promise<void> | null = null
const renew = () => (newest ??= fetch('https://stac.overturemaps.org/catalog.json', { signal: AbortSignal.timeout(10_000) }).then(r => r.json()).then(j => { if (/^\d{4}-\d\d-\d\d\.\d+$/.test(j.latest) && j.latest !== release.name) { release.name = j.latest; archives.clear() } }))
async function tile(theme: string, z: number, x: number, y: number, layers: string[]): Promise<Record<string, Shape[]>> {
  const get = () => { const a = archives.get(theme) ?? new PMTiles(`${TILES}/${release.name}/${theme}.pmtiles`); archives.set(theme, a); return a.getZxy(z, x, y) }
  const got = await get().catch(() => new Promise(r => setTimeout(r, 700)).then(get)).catch(() => renew().then(get)).catch(() => new Promise(r => setTimeout(r, 3000)).then(get)) as Awaited<ReturnType<typeof get>>
  const out: Record<string, Shape[]> = Object.fromEntries(layers.map(l => [l, []])); if (!got) return out
  const v = new VectorTile(new PbfReader(new Uint8Array(got.data)))
  for (const l of layers) {
    const L = v.layers[l]; if (!L) continue
    for (let i = 0; i < L.length; i++) {
      const f: VectorTileFeature = L.feature(i), g = f.loadGeometry(), e = f.extent
      let sx = 0, sy = 0, m = 0; for (const p of g[0] ?? []) { sx += p.x; sy += p.y; m++ }
      const inTile = m > 0 && sx / m >= 0 && sx / m < e && sy / m >= 0 && sy / m < e // shapes on an edge appear in two tiles
      out[l].push({ type: f.type as 1 | 2 | 3, p: f.properties, inTile, rings: g.map(r => r.map(p => [lonOf(x + p.x / e, z), latOf(y + p.y / e, z)] as [number, number])) })
    }
  }
  return out
}
const middle = (r: Ring): [number, number] => { let x = 0, y = 0; const n = r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.length - 1 : r.length; for (let i = 0; i < n; i++) { x += r[i][0]; y += r[i][1] } return [x / n, y / n] }
/** Run jobs a few at a time, so a slow connection is not flooded. */
export async function pool<T>(jobs: (() => Promise<T>)[], width: number, each: (r: T, i: number) => void) {
  let next = 0
  await Promise.all(Array.from({ length: Math.min(width, jobs.length) }, async () => { while (next < jobs.length) { const i = next++; each(await jobs[i](), i) } }))
}
const grid = (b: { x0: number; y0: number; n: number }) => Array.from({ length: b.n * b.n }, (_, i) => [b.x0 + (i % b.n), b.y0 + Math.floor(i / b.n)])

// ---- water ----------------------------------------------------------------
/** A picture of the water, one byte per pixel, and which pixels are within NEAR metres of it. */
export class WaterMap {
  w: number; h: number; metres: number; bits: Uint8Array; near: Uint8Array | null = null
  constructor(w: number, h: number, metres: number) { this.w = w; this.h = h; this.metres = metres; this.bits = new Uint8Array(w * h) }
  fill(rings: Ring[]) { // even-odd, so islands stay dry
    let top = Infinity, low = -Infinity; for (const r of rings) for (const p of r) { top = Math.min(top, p[1]); low = Math.max(low, p[1]) }
    for (let y = Math.max(0, Math.floor(top)); y <= Math.min(this.h - 1, Math.ceil(low)); y++) {
      const cut: number[] = [], v = y + 0.5
      for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > v) !== (r[j][1] > v)) cut.push(r[i][0] + ((v - r[i][1]) / (r[j][1] - r[i][1])) * (r[j][0] - r[i][0]))
      cut.sort((a, b) => a - b)
      for (let k = 0; k + 1 < cut.length; k += 2) for (let x = Math.max(0, Math.round(cut[k])); x < Math.min(this.w, Math.round(cut[k + 1])); x++) this.bits[y * this.w + x] = 1
    }
    for (const r of rings) this.line(r) // ponds smaller than a pixel still count
  }
  line(r: Ring) {
    for (let i = 1; i < r.length; i++) { const [ax, ay] = r[i - 1], [bx, by] = r[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay))); if (n > 20_000) continue; for (let k = 0; k <= n; k++) this.set(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n) }
  }
  set(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y); if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.bits[j * this.w + i] = 1 }
  spread() {
    const r = Math.max(1, Math.round(NEAR / this.metres)), { w, h, bits } = this, out = new Uint8Array(bits), disc: number[][] = []
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) disc.push([i, j])
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!bits[y * w + x]) continue
      if (x && y && x < w - 1 && y < h - 1 && bits[y * w + x - 1] && bits[y * w + x + 1] && bits[(y - 1) * w + x] && bits[(y + 1) * w + x]) continue // only edges can reach new pixels
      for (const [i, j] of disc) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < w && b < h) out[b * w + a] = 1 }
    }
    this.near = out
  }
  at(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y); return i >= 0 && j >= 0 && i < this.w && j < this.h ? this.near![j * this.w + i] : 0 }
}

// ---- children -------------------------------------------------------------
async function raster(service: string, box: Box, w: number, h: number, extra: Record<string, string>): Promise<Float32Array> {
  const q = new URLSearchParams({ bbox: [box.west, box.south, box.east, box.north].join(','), bboxSR: '4326', imageSR: '4326', size: `${w},${h}`, format: 'bsq', pixelType: 'F32', noData: '-1', interpolation: 'RSP_NearestNeighbor', f: 'image', ...extra })
  const r = await fetch(`${POP}/${service}/ImageServer/exportImage?${q}`, { signal: AbortSignal.timeout(30_000) }), b = await r.arrayBuffer()
  if (!r.ok || b.byteLength < w * h * 4) throw new Error(`population ${r.status}`)
  return new Float32Array(b.slice(0, w * h * 4)).map(v => (v > 0 && v < 1e6 ? v : 0))
}
const YEAR = 1577836800000 // 2020, the newest year this service has
const sum = (a: Iterable<number>) => { let t = 0; for (const v of a) t += v; return t }
export interface People { w: number; h: number; people: Float32Array; share: number }
/** First choice: children under five counted in 30 m squares (Meta and CIESIN). It has no layer for ages 1 to 4, so four fifths are used. */
export const source = { children: async (box: Box): Promise<{ w: number; h: number; kids: number[] }> => {
  const { west, south, east, north } = box, r = await fetch('/api/children', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ west, south, east, north }), signal: AbortSignal.timeout(25_000) })
  if (!r.ok) throw new Error(`children ${r.status}`); return r.json()
} }
async function counted(box: Box): Promise<People> {
  const c = await source.children(box); if (!c.kids.length || sum(c.kids) < 5) throw new Error('not counted here')
  return { w: c.w, h: c.h, people: Float32Array.from(c.kids), share: 0.8 }
}
/** Second choice: WorldPop's older estimate of everybody, and the share who are aged 1 to 4. */
async function people(box: Box): Promise<People> {
  const w = Math.round((box.east - box.west) / 0.00083333), h = Math.round((box.north - box.south) / 0.00083333), kw = Math.max(2, Math.round(w / 10)), kh = Math.max(2, Math.round(h / 10))
  const age = (sex: string) => raster('WorldPop_Population_Cohorts_1km', box, kw, kh, { mosaicRule: JSON.stringify({ multidimensionalDefinition: [{ variableName: `${sex} age 1.00 to 4.99 years`, dimensionName: 'StdTime', values: [YEAR] }] }) })
  const [all, girls, boys] = await Promise.all([raster('WorldPop_Total_Population_100m', box, w, h, { time: String(YEAR) }), age('Females'), age('Males')])
  const total = sum(all), kids = sum(girls) + sum(boys)
  if (total < 1 || kids < 1) throw new Error('nobody lives here')
  return { w, h, people: all, share: Math.min(0.3, kids / total) }
}

/** Share the children out over the homes: first inside each 100 m square, then, where a square has people but no mapped home, over the homes nearby. */
export function kidsPerHome(homes: Ring, box: Box, p: People): Float64Array {
  const B = 5, col = homes.map(h => Math.min(p.w - 1, Math.max(0, Math.floor(((h[0] - box.west) / (box.east - box.west)) * p.w)))), row = homes.map(h => Math.min(p.h - 1, Math.max(0, Math.floor(((box.north - h[1]) / (box.north - box.south)) * p.h))))
  const inSquare = new Map<number, number>(), inBlock = new Map<number, number>(), spare = new Map<number, number>()
  const sq = (i: number) => row[i] * p.w + col[i], bl = (x: number, y: number) => Math.floor(y / B) * 10_000 + Math.floor(x / B)
  homes.forEach((_, i) => { inSquare.set(sq(i), (inSquare.get(sq(i)) ?? 0) + 1); const b = bl(col[i], row[i]); inBlock.set(b, (inBlock.get(b) ?? 0) + 1) })
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!inSquare.has(y * p.w + x)) { const b = bl(x, y); spare.set(b, (spare.get(b) ?? 0) + p.people[y * p.w + x]) }
  return Float64Array.from(homes, (_, i) => { const b = bl(col[i], row[i]); return Math.min(3, p.share * (p.people[sq(i)] / inSquare.get(sq(i))! + (spare.get(b) ?? 0) / inBlock.get(b)!)) })
}

// ---- places a centre could use --------------------------------------------
interface Site { name: string; at: [number, number]; kind: string; rank: number }
const KIND: [RegExp, string][] = [[/kindergarten|preschool|day_?care|child_?care|nursery_school/, 'preschool'], [/community_center|community_centre|youth_|cultural_center|social_or_community|civic_organization/, 'hall'], [/^(elementary_|primary_|middle_|high_|secondary_|public_|private_)?school$|place_of_learning|^school/, 'school'], [/library/, 'library'], [/place_of_worship|mosque|church|temple|religious_organization/, 'worship'], [/^clinic|health_center|outpatient/, 'clinic']]
export const kindOf = (c: string) => KIND.find(([r]) => r.test(c))?.[1] ?? null
const nameOf = (p: Record<string, any>): string => {
  let n: any = {}; try { n = JSON.parse(p.names ?? '{}') } catch { /* no names */ }
  return String(n.common?.en ?? p['@name'] ?? n.primary ?? '').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/\s*[.,;]+$/, '')
}
/** The same school often appears twice. Keep the better named one within 80 m, then thin out until there are at most `most`. */
export function tidySites(list: Site[], metres: (a: [number, number], b: [number, number]) => number, most: number): Site[] {
  const out: Site[] = []
  for (const s of [...list].sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name) || a.at[0] - b.at[0] || a.at[1] - b.at[1])) if (!out.some(o => metres(o.at, s.at) < 80)) out.push(s)
  for (let gap = 120; out.length > most; gap += 40) for (let i = out.length - 1; i > 0 && out.length > most; i--) if (out.some((o, j) => j < i && metres(o.at, out[i].at) < gap)) out.splice(i, 1)
  return out
}

const COMPASS = ['north-west', 'north', 'north-east', 'west', 'centre', 'east', 'south-west', 'south', 'south-east']
export type Satellite = (box: Box) => Promise<{ w: number; h: number; wet: (x: number, y: number) => boolean } | null>
export type Paint = (m: WaterMap) => string

export async function build(lon: number, lat: number, on: (s: Stage, n: number) => void, satellite: Satellite, paint: Paint): Promise<Bundle> {
  // 1. Homes, from the middle outwards, until there are enough or the box is full.
  const ids = new Set<string>(), homes: Ring = [], seen: Site[] = []
  const readHomes = (s: Record<string, Shape[]>) => {
    for (const b of s.building) {
      if (b.type !== 3 || !b.inTile || b.p.is_underground || ids.has(b.p.id)) continue
      ids.add(b.p.id); const at = middle(b.rings[0]), sub = b.p.subtype as string | undefined
      if (sub === 'education' || sub === 'religious' || sub === 'civic') { const n = nameOf(b.p); if (n) seen.push({ name: n, at, kind: sub === 'education' ? 'school' : sub === 'religious' ? 'worship' : 'hall', rank: 2 }) }
      else if (!sub || sub === 'residential') homes.push(at)
    }
    on('homes', homes.length)
  }
  let box = boxAround(lon, lat, 3); const done = new Set<string>()
  for (const n of [3, 5]) {
    const b = boxAround(lon, lat, n), todo = grid(b).filter(([x, y]) => !done.has(`${x}/${y}`)); todo.forEach(([x, y]) => done.add(`${x}/${y}`))
    await pool(todo.map(([x, y]) => () => tile('buildings', Z, x, y, ['building'])), 5, readHomes); box = b
    if (homes.length > ENOUGH) break
  }
  if (homes.length < 30) throw new Error('few-homes')
  homes.sort((a, b) => a[0] - b[0] || a[1] - b[1]) // tiles arrive in any order; sorted, the same town always gives the same numbers
  const lon0 = (box.west + box.east) / 2, lat0 = (box.north + box.south) / 2, kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 110574
  const xy = (p: [number, number]) => ({ x: (p[0] - lon0) * kx, y: (p[1] - lat0) * ky }), metres = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * ky)

  const kidsReady = counted(box).catch(() => null) // asked for now, used after the water

  // 2. Water: shapes people drew, small canals and streams, and what the satellites saw.
  const PX = 1100, wide = (box.east - box.west) * kx, tall = (box.north - box.south) * ky, map = new WaterMap(PX, Math.round((PX * tall) / wide), wide / PX)
  const px = (p: [number, number]): [number, number] => [((p[0] - box.west) / (box.east - box.west)) * map.w, ((box.north - p[1]) / (box.north - box.south)) * map.h]
  const cover = (z: number) => { const x0 = Math.floor(xOf(box.west + 1e-7, z)), x1 = Math.floor(xOf(box.east - 1e-7, z)), y0 = Math.floor(yOf(box.north - 1e-7, z)), y1 = Math.floor(yOf(box.south + 1e-7, z)), l: number[][] = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push([x, y]); return l }
  let shapes = 0; const land: Site[] = []
  const sky = satellite(box).catch(() => null)
  await pool(cover(13).map(([x, y]) => () => tile('base', 13, x, y, ['water', 'land_use'])), 4, s => {
    for (const w of s.water) {
      if (w.type === 1 || w.p.is_salt === 'never' || /fountain|sewage|wastewater|dam|weir/.test(String(w.p.class))) continue
      const r = w.rings.map(q => q.map(px)); w.type === 3 ? map.fill(r) : r.forEach(q => map.line(q)); shapes++
    }
    for (const l of s.land_use) if (l.type === 3 && l.p.subtype === 'education' && kindOf(String(l.p.class))) { const n = nameOf(l.p); if (n) land.push({ name: n, at: middle(l.rings[0]), kind: kindOf(String(l.p.class))!, rank: 1 }) }
    on('water', shapes)
  })
  const sat = await sky
  if (sat) for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (!map.bits[y * map.w + x] && sat.wet((x / map.w) * sat.w, (y / map.h) * sat.h)) map.bits[y * map.w + x] = 1
  map.spread()

  // 3. Children, shared out over the homes.
  let kids: Float64Array, from: 'hrsl' | 'worldpop' | 'guess' = 'hrsl'
  const crowd = await kidsReady ?? (from = 'worldpop', await people(box).catch(() => null))
  if (crowd) kids = kidsPerHome(homes, box, crowd); else { from = 'guess'; kids = new Float64Array(homes.length).fill(0.4) }
  const near = homes.map(h => map.at(...px(h))), cellAt = new Map<string, number>(), cells: { n: number; x: number; y: number; near: number; other: number }[] = []
  const rows = homes.map((h, i) => {
    const { x, y } = xy(h), key = `${Math.floor(x / 110)},${Math.floor(y / 110)}`; let c = cellAt.get(key); if (c === undefined) { c = cells.length; cellAt.set(key, c); cells.push({ n: 0, x: 0, y: 0, near: 0, other: 0 }) }
    const q = cells[c]; q.n++; q.x += x; q.y += y; near[i] ? (q.near += kids[i]) : (q.other += kids[i])
    return [+h[0].toFixed(5), +h[1].toFixed(5), c, near[i] ? 1 : 0]
  })
  cells.forEach(c => { c.x /= c.n; c.y /= c.n }); on('children', Math.round(sum(kids)))

  // 4. Schools, halls and places of worship that exist, then yards in the settlements none of them can serve.
  const names: { name: string; at: [number, number]; big: number }[] = []
  await Promise.all([
    pool(grid(box).map(([x, y]) => () => tile('places', Z, x, y, ['place'])), 5, s => {
      for (const p of s.place) { if (!p.inTile || (p.p.confidence ?? 1) < 0.4 || p.p.operating_status === 'permanently_closed') continue; const k = kindOf(String(p.p.basic_category ?? '')), n = nameOf(p.p); if (k && n) seen.push({ name: n, at: p.rings[0][0], kind: k, rank: k === 'preschool' ? 0 : 1 }) }
      on('sites', seen.length)
    }),
    pool(cover(12).map(([x, y]) => () => tile('divisions', 12, x, y, ['division'])), 4, s => { for (const d of s.division) { const n = nameOf(d.p); if (n && d.inTile && !/county|region|country/.test(String(d.p.subtype))) names.push({ name: n, at: d.rings[0][0], big: ({ city: 0, town: 1, village: 2 } as Record<string, number>)[d.p.class] ?? 3 }) } }).catch(() => {}),
  ])
  const inside = (p: [number, number]) => p[0] > box.west && p[0] < box.east && p[1] > box.south && p[1] < box.north
  const real = tidySites([...seen, ...land].filter(s => inside(s.at)), metres, 130)
  const total = (c: typeof cells[0]) => c.near + c.other, reach = 400, sites = real.map(s => ({ ...s, ...xy(s.at) }))
  const covered = cells.map(c => sites.some(s => Math.hypot(s.x - c.x, s.y - c.y) < reach)), close = cells.map((c, i) => (covered[i] ? [] : cells.map((d, j) => ({ j, d: Math.hypot(d.x - c.x, d.y - c.y) })).filter(q => q.d < reach).map(q => q.j)))
  const town = (p: { x: number; y: number }) => names.map(n => ({ n, d: Math.hypot(xy(n.at).x - p.x, xy(n.at).y - p.y) })).sort((a, b) => a.d - b.d)[0]
  let yards = 0
  for (; yards < 180 - real.length;) {
    let best = -1, most = 12 // a centre needs at least a dozen children nearby
    cells.forEach((_, i) => { if (covered[i]) return; let t = 0; for (const j of close[i]) if (!covered[j]) t += total(cells[j]); if (t > most) { most = t; best = i } })
    if (best < 0) break
    const c = cells[best], where = town(c), at: [number, number] = [lon0 + c.x / kx, lat0 + c.y / ky]
    sites.push({ name: where && where.d < 4000 ? `Yard near ${where.n.name}` : 'Yard', at, kind: 'yard', rank: 9, x: c.x, y: c.y }); yards++
    for (const j of close[best]) covered[j] = true
  }
  if (sites.length < 3) throw new Error('few-homes')
  on('sites', sites.length)

  // 5. Nine parts, each named after the biggest settlement in it.
  const used = new Set<string>(), unions = COMPASS.map((c, i) => {
    const w = box.west + ((i % 3) * (box.east - box.west)) / 3, e = w + (box.east - box.west) / 3, n = box.north - (Math.floor(i / 3) * (box.north - box.south)) / 3, s = n - (box.north - box.south) / 3
    const best = names.filter(q => q.at[0] > w && q.at[0] <= e && q.at[1] > s && q.at[1] <= n && !used.has(q.name)).sort((a, b) => a.big - b.big || a.name.localeCompare(b.name))[0], name = best?.name ?? c; used.add(name)
    return { name, ring: [[w, n], [e, n], [e, s], [w, s]] as Ring, c: [(w + e) / 2, (n + s) / 2] as [number, number] }
  })
  const partOf = (p: [number, number]) => Math.min(2, Math.max(0, Math.floor(((p[0] - box.west) / (box.east - box.west)) * 3))) + 3 * Math.min(2, Math.max(0, Math.floor(((box.north - p[1]) / (box.north - box.south)) * 3)))
  const count = new Map<string, number>()
  const centres = sites.map(s => { const n = (count.get(s.name) ?? 0) + 1; count.set(s.name, n); return { id: n > 1 ? `${s.name} (${n})` : s.name, x: Math.round(s.x), y: Math.round(s.y), u: partOf(s.at), kind: s.kind } })
  const r1 = (v: number) => Math.round(v * 1000) / 1000
  return {
    area: { origin: [lon0, lat0], kx, ky, nearMetres: NEAR, unions, cells: cells.map(c => [Math.round(c.x), Math.round(c.y), r1(c.near), r1(c.other)]), centres },
    homes: rows, ponds: [], corners: [[box.west, box.north], [box.east, box.north], [box.east, box.south], [box.west, box.south]], water: paint(map),
    notes: { homes: homes.length, children: Math.round(sum(kids)), guessed: from === 'guess', low: sum(kids) / homes.length < 0.12, from, real: real.length, yards, satellite: !!sat },
  }
}

// ---- the two steps that need a browser -------------------------------------
/** Water the satellites saw at least half of the time, 1984 to 2021, in 30 m pixels. */
export const browserSatellite: Satellite = async box => {
  const z = 13, x0 = Math.floor(xOf(box.west + 1e-7, z)), x1 = Math.floor(xOf(box.east - 1e-7, z)), y0 = Math.floor(yOf(box.north - 1e-7, z)), y1 = Math.floor(yOf(box.south + 1e-7, z))
  const c = document.createElement('canvas'); c.width = (x1 - x0 + 1) * 256; c.height = (y1 - y0 + 1) * 256; const g = c.getContext('2d', { willReadFrequently: true })!
  await Promise.all(Array.from({ length: (x1 - x0 + 1) * (y1 - y0 + 1) }, async (_, i) => {
    const x = x0 + (i % (x1 - x0 + 1)), y = y0 + Math.floor(i / (x1 - x0 + 1)), r = await fetch(`https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/${z}/${x}/${y}.png`, { signal: AbortSignal.timeout(15_000) })
    if (r.ok) g.drawImage(await createImageBitmap(await r.blob()), (x - x0) * 256, (y - y0) * 256)
  }))
  const d = g.getImageData(0, 0, c.width, c.height).data, fx = (xOf(box.west, z) - x0) * 256, fy = (yOf(box.north, z) - y0) * 256, w = (xOf(box.east, z) - xOf(box.west, z)) * 256, h = (yOf(box.south, z) - yOf(box.north, z)) * 256
  // The tiles run from white over pink (half of the time) to blue (always), so less green means water more often.
  return { w, h, wet: (x, y) => { const i = (Math.min(c.height - 1, Math.floor(fy + y)) * c.width + Math.min(c.width - 1, Math.floor(fx + x))) * 4; return d[i + 3] > 100 && d[i + 1] <= 187 } }
}
export const browserPaint: Paint = m => {
  const c = document.createElement('canvas'); c.width = m.w; c.height = m.h; const g = c.getContext('2d')!, i = g.createImageData(m.w, m.h)
  m.bits.forEach((b, k) => { if (b) { i.data[k * 4] = 43; i.data[k * 4 + 1] = 150; i.data[k * 4 + 2] = 170; i.data[k * 4 + 3] = 255 } })
  g.putImageData(i, 0, 0); return c.toDataURL()
}

export interface Found { name: string; region: string; country: string; lat: number; lon: number }
/** Search by name with Photon, which is built on OpenStreetMap. */
/** Two free services know where places are. The second one is asked when the first is down or has never heard of the place. */
const OUT = 6000, ask = async (url: string) => { const r = await fetch(url, { signal: AbortSignal.timeout(OUT) }); if (!r.ok) throw new Error('search'); return r.json() }
/** Names typed in their own script are looked up in that language. */
const tongue = (s: string) => (/[\u0980-\u09ff]/.test(s) ? 'bn' : /[\u0600-\u06ff]/.test(s) ? 'ar' : /[\u0400-\u04ff]/.test(s) ? 'ru' : /[\u4e00-\u9fff]/.test(s) ? 'zh' : 'en')
const only = (list: Found[]) => { const seen = new Set<string>(); return list.map(sameCentre).filter(f => { const k = `${f.name}|${f.region}|${f.country}`; return f.name && !seen.has(k) && seen.add(k) }).slice(0, 5) }
/** "Kisumu, Kenya" means Kisumu, with the places in Kenya first. */
export async function meteo(q: string): Promise<Found[]> {
  const [name, ...rest] = q.split(',').map(s => s.trim()).filter(Boolean), where = rest.join(' ').toLowerCase()
  const j = await ask(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name, count: where ? '50' : '10', language: tongue(name) })}`)
  const list = ((j.results ?? []) as any[]).filter(f => /^(PPL|ADM)/.test(f.feature_code ?? 'PPL')).map((f): Found & { fits: boolean } => ({ name: f.name, region: f.admin1 && f.admin1 !== f.name ? f.admin1 : '', country: f.country ?? '', lat: f.latitude, lon: f.longitude, fits: !!where && [f.country, f.country_code, f.admin1, f.admin2].some(x => x && (where.includes(x.toLowerCase()) || x.toLowerCase().includes(where))) }))
  const fit = list.filter(f => f.fits); return only((fit.length ? fit : list).map(({ fits: _, ...f }) => f))
}
export async function photon(q: string): Promise<Found[]> {
  const j = await ask(`https://photon.komoot.io/api/?${new URLSearchParams({ q, limit: '7', lang: 'en' })}&layer=city&layer=district&layer=locality&layer=county`)
  return only((j.features as any[]).map(f => ({ name: f.properties.name as string, region: [f.properties.county, f.properties.state].filter(Boolean)[0] ?? '', country: f.properties.country ?? '', lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] })))
}
export async function search(q: string, services = [meteo, photon]): Promise<Found[]> {
  let answered = false
  for (const s of services) try { const list = await s(q); answered = true; if (list.length) return list } catch { /* ask the next one */ }
  if (!answered) throw new Error('search'); return []
}
