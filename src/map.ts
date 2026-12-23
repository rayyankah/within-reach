import * as maplibregl from 'maplibre-gl'
import type { GeoJSON } from 'geojson'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { drawnPonds, homePoints, homes, nearMetres, toLngLat, unions, waterCorners, waterPicture, type LngLat } from './data'
import { centres, result, rise, state } from './state'
import { DEFAULTS } from './solver'
import { place } from './places'
import { FlatMap, worldOf } from './flat-map'
import { floodPicture } from './high-water'

maplibregl.setWorkerUrl(workerUrl)
export const REACH = DEFAULTS.maxWalk / DEFAULTS.detour // straight-line metres
const points = (list: LngLat[], props: (i: number) => object = () => ({})) => ({
  type: 'FeatureCollection' as const,
  features: list.map((coordinates, i) => ({ type: 'Feature' as const, properties: props(i), geometry: { type: 'Point' as const, coordinates } })),
})
const areas = (rings: LngLat[][]) => ({
  type: 'FeatureCollection' as const,
  features: rings.map(r => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [[...r, r[0]]] } })),
})
const circle = (x: number, y: number, r: number) => Array.from({ length: 48 }, (_, a) => toLngLat(x + r * Math.cos((a * Math.PI) / 24), y + r * Math.sin((a * Math.PI) / 24)))

const LAND = '#0c2a33', AROUND = place.live ? LAND : '#06181f' // a built map is a square cut out of the country, so the land goes on past its edge
const credit = place.live ? place.credit : `${place.credit} Hand-drawn water: © OpenStreetMap contributors, via Overture (ODbL). Children: WorldPop 2025 (CC BY 4.0). Water: contains modified Copernicus Sentinel data 2025-26.`
const FLAT = 'within-reach/flat'
const wantFlat = () => { try { return sessionStorage.getItem(FLAT) === '1' } catch { return false } }
/** From now on, in this tab, draw without 3D graphics. */
export const useFlat = () => { try { sessionStorage.setItem(FLAT, '1') } catch { /* private mode */ } }
function glMap() {
  if (wantFlat()) return null
  try {
    const m = new maplibregl.Map({
      container: 'map', attributionControl: false, minZoom: 8.5, maxZoom: 17, center: [place.lon, place.lat], zoom: 10.5, dragRotate: false, pitchWithRotate: false,
      style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': AROUND } }] },
    })
    m.touchZoomRotate.disableRotation()
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: credit }))
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    return m
  } catch (e) { console.info('No WebGL here, so the map is drawn on a plain canvas.', e); return null }
}
const gl = glMap(), flat = gl ? null : new FlatMap({ container: 'map', center: [place.lon, place.lat], zoom: 10.5, minZoom: 8.5, maxZoom: 17, credit })
interface Board {
  getContainer(): HTMLElement; getCanvas(): HTMLCanvasElement; getCanvasContainer(): HTMLElement; getZoom(): number
  project(p: LngLat): { x: number; y: number }; on(type: string, f: (e: any) => void): unknown
  flyTo(c: { center?: LngLat; zoom?: number; offset?: [number, number] }): unknown; easeTo(c: { zoom?: number }): unknown
}
export const map = (gl ?? flat) as unknown as Board

/** 0 closed, 1 open in the plan, 2 the visitor's own pick, 3 both. */
export interface View { chosen: number[]; mine?: number[] }
let view: View | null = null
export const showView = (v: View | null) => { view = v; drawPlan() }

function door(kind: number): HTMLCanvasElement {
  const open = kind > 0, edge = ['#a9cdd0', '#fff3d6', '#54d6e6', '#54d6e6'][kind], fill = ['#12323c', '#ff6b4a', '#0d5866', '#ff6b4a'][kind]
  const c = document.createElement('canvas'); c.width = 52; c.height = 64
  const g = c.getContext('2d')!
  g.beginPath(); g.moveTo(8, 58); g.lineTo(8, 26); g.arc(26, 26, 18, Math.PI, 0); g.lineTo(44, 58); g.closePath()
  g.fillStyle = fill; g.fill(); g.lineWidth = kind > 1 ? 7 : 5; g.strokeStyle = edge; g.stroke()
  g.beginPath()
  if (open) { g.moveTo(17, 58); g.lineTo(17, 28); g.lineTo(32, 20); g.lineTo(32, 58); g.closePath(); g.fillStyle = '#ffd98a' }
  else { g.arc(35, 42, 3, 0, 7); g.fillStyle = edge }
  g.fill()
  return c
}

const bounds = unions.flatMap(u => u.ring).reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds())
export const showAll = (duration = 900) => {
  const w = map.getContainer().clientWidth, padding = w > 700 ? { top: 76, bottom: 26, left: w > 900 ? 176 : 24, right: 56 } : { top: 46, bottom: 12, left: 12, right: 12 } // the key stands on the left
  gl ? gl.fitBounds(bounds, { padding, duration }) : flat!.fitBounds(bounds, { padding, duration })
}
export const flyTo = (x: number, y: number, zoom = 14.4) => map.flyTo({ center: toLngLat(x, y), zoom, offset: [0, 20] })

/** Where the map was cut out of the country, let it fade instead of ending in a straight line. */
function fadeEdges(g: CanvasRenderingContext2D) {
  if (!place.live) return
  const { width: w, height: h } = g.canvas, m = Math.round(w * 0.035); g.save(); g.globalCompositeOperation = 'destination-in'
  for (const [x1, y1] of [[1, 0], [0, 1]]) { const f = g.createLinearGradient(0, 0, x1 * w, y1 * h), e = m / (x1 ? w : h); f.addColorStop(0, '#0000'); f.addColorStop(e, '#000'); f.addColorStop(1 - e, '#000'); f.addColorStop(1, '#0000'); g.fillStyle = f; g.fillRect(0, 0, w, h) }
  g.restore()
}
async function waterCanvas() {
  const img = new Image(); img.src = waterPicture; await img.decode()
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d')!; g.drawImage(img, 0, 0); fadeEdges(g); return c
}

/** All homes as one picture for the wide view: tens of thousands of separate points take seconds to appear on a slow laptop. */
function homesPicture() {
  const w = bounds.getWest(), n = bounds.getNorth(), dx = bounds.getEast() - w, dy = n - bounds.getSouth()
  const c = document.createElement('canvas'); c.width = 1100; c.height = Math.round((1100 * dy) / (dx * Math.cos((place.lat * Math.PI) / 180)))
  const g = c.getContext('2d')!; g.fillStyle = 'rgba(255,214,150,.42)'
  for (const [lon, lat] of homePoints) g.fillRect(((lon - w) / dx) * c.width - 1, ((n - lat) / dy) * c.height - 1, 2, 2)
  fadeEdges(g)
  const e = bounds.getEast(), s = bounds.getSouth()
  return { url: c.toDataURL(), canvas: c, coordinates: [[w, n], [e, n], [e, s], [w, s]] as [LngLat, LngLat, LngLat, LngLat] }
}

const openDoors = () => {
  const on = new Set(view ? view.chosen : result?.plan.chosen), mine = new Set(view?.mine)
  return points(centres().map(c => toLngLat(c.x, c.y)), i => ({ i, open: (on.has(i) ? 1 : 0) + (mine.has(i) ? 2 : 0) }))
}
const reachRings = () => areas([...new Set(view ? [...view.chosen, ...(view.mine ?? [])] : result?.plan.chosen ?? [])].map(i => circle(centres()[i].x, centres()[i].y, REACH)))
const reportDots = () => points(state.reports.map(r => toLngLat(r.x, r.y)), i => ({ id: state.reports[i].id }))

/** Homes beside water that people reported: they turn red like the others. */
function toldHomes() {
  const open = state.reports.filter(r => r.fenced !== 'yes')
  return points(open.length ? homePoints.filter((_, i) => { const h = homes[i]; return !h.near && open.some(r => Math.abs(h.x - r.x) <= nearMetres && Math.hypot(h.x - r.x, h.y - r.y) <= nearMetres) }) : [])
}

let ready = false, risky = false
let repaint = () => {}
/** Show the homes that stand beside water, in red. */
export function showRisk(on: boolean) { risky = on; if (flat) flat.draw(); else if (ready) for (const l of ['risk', 'told']) gl!.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none') }
/** The wider water changed: show the new picture. */
export function drawFlood() {
  if (!ready) return
  if (flat) return flat.draw()
  gl!.setLayoutProperty('flood', 'visibility', rise > 0 ? 'visible' : 'none')
  const s = gl!.getSource('flood') as maplibregl.CanvasSource; if (rise > 0) { s.play(); gl!.once('idle', () => s.pause()) }
}
export function drawPlan() {
  if (!ready) return
  if (flat) return repaint()
  for (const [id, data] of [['centres', openDoors()], ['reach', reachRings()], ['reports', reportDots()], ['told', toldHomes()]] as const) (gl!.getSource(id) as maplibregl.GeoJSONSource).setData(data)
}
for (const u of unions) {
  if (!u.c) continue // a smaller island of an area that already has a label
  const el = document.createElement('div'); el.className = 'union'; el.textContent = u.name
  gl ? new maplibregl.Marker({ element: el }).setLngLat(u.c).addTo(gl) : flat!.pin(el, u.c)
}

let pop: { remove(): unknown } | null = null
export function popup(x: number, y: number, html: string, wire?: (el: HTMLElement) => void) {
  pop?.remove()
  if (gl) { const p = new maplibregl.Popup({ offset: 18, maxWidth: '280px', focusAfterOpen: false }).setLngLat(toLngLat(x, y)).setHTML(html).addTo(gl); pop = p; return wire?.(p.getElement()) }
  const el = document.createElement('div'); el.className = 'maplibregl-popup maplibregl-popup-anchor-bottom'; el.style.maxWidth = '280px'
  el.innerHTML = `<div class="maplibregl-popup-tip"></div><div class="maplibregl-popup-content"><button type="button" class="maplibregl-popup-close-button" aria-label="Close">×</button>${html}</div>`
  pop = { remove: flat!.pin(el, toLngLat(x, y), 22) }; el.querySelector<HTMLElement>('.maplibregl-popup-close-button')!.onclick = closePopup; wire?.(el)
}
export const closePopup = () => { pop?.remove(); pop = null }

/** Wait for one tap on the map. Resolves null if cancelled. */
let finish: ((p: LngLat | null) => void) | null = null
export function askForPoint(): Promise<LngLat | null> {
  finish?.(null); closePopup(); map.getCanvas().style.cursor = 'crosshair'
  return new Promise(ok => { finish = p => { finish = null; map.getCanvas().style.cursor = ''; ok(p) } })
}
export const givePoint = (p: LngLat | null) => finish?.(p)
export const isPlacing = () => finish !== null

/** The same layers in the same order, on a plain canvas. */
async function paintFlat(m: FlatMap) {
  const doors = [0, 1, 2, 3].map(door), water = await waterCanvas(), homesFar = homesPicture().canvas, homeAt = worldOf(homePoints), [wa, , wc] = waterCorners
  const land = unions.map(u => worldOf(u.ring)), ponds = drawnPonds.map(worldOf), box = worldOf([[bounds.getWest(), bounds.getNorth()], [bounds.getEast(), bounds.getSouth()], wa, wc])
  let sites: { p: Float64Array; open: number[] } = { p: new Float64Array(0), open: [] }, rings: Float64Array[] = [], told = new Float64Array(0), notes = new Float64Array(0)
  repaint = () => {
    const s = openDoors(); sites = { p: worldOf(s.features.map(f => f.geometry.coordinates)), open: s.features.map(f => (f.properties as { open: number }).open) }
    rings = reachRings().features.map(f => worldOf(f.geometry.coordinates[0])); told = worldOf(toldHomes().features.map(f => f.geometry.coordinates)); notes = worldOf(state.reports.map(r => toLngLat(r.x, r.y))); m.draw()
  }
  const grow = (z: number, ...s: number[]) => { let i = 0; while (i + 2 < s.length - 2 && z > s[i + 2]) i += 2; const [a, va, b, vb] = s.slice(i, i + 4), t = Math.min(1, Math.max(0, (2 ** (z - a) - 1) / (2 ** (b - a) - 1))); return va + (vb - va) * t }
  m.paint = g => {
    const w = m.getContainer().clientWidth, h = m.getContainer().clientHeight, z = m.getZoom()
    const path = (p: Float64Array) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) { const q = m.put(p[i], p[i + 1]); g.lineTo(q.x, q.y) } g.closePath() }
    const picture = (c: HTMLCanvasElement, p: number) => { const a = m.put(box[p], box[p + 1]), b = m.put(box[p + 2], box[p + 3]); g.drawImage(c, a.x, a.y, b.x - a.x, b.y - a.y) }
    const each = (p: Float64Array, f: (x: number, y: number, i: number) => void) => { for (let i = 0; i < p.length; i += 2) { const q = m.put(p[i], p[i + 1]); if (q.x > -30 && q.y > -40 && q.x < w + 30 && q.y < h + 40) f(q.x, q.y, i / 2) } }
    const dots = (p: Float64Array, r: number, only?: (i: number) => boolean) => { g.beginPath(); each(p, (x, y, i) => { if (only && !only(i)) return; if (r < 2) g.rect(x - r, y - r, 2 * r, 2 * r); else { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7) } }); g.fill() }
    g.fillStyle = AROUND; g.fillRect(0, 0, w, h); g.fillStyle = LAND; for (const u of land) { path(u); g.fill() }
    g.imageSmoothingEnabled = z < 13; g.filter = 'none'; picture(water, 4); g.imageSmoothingEnabled = true
    g.fillStyle = '#2fb7c9'; for (const p of ponds) { path(p); g.fill() }
    if (z < 12.5) picture(homesFar, 0); else { g.fillStyle = z < 13.2 ? 'rgba(255,215,150,.42)' : 'rgba(255,215,150,.75)'; dots(homeAt, grow(z, 12, 0.9, 13, 1.1, 17, 5)) }
    if (rise > 0) picture(floodPicture, 4)
    g.fillStyle = 'rgba(255,196,92,.16)'; for (const r of rings) { path(r); g.fill() }
    if (risky) { g.fillStyle = 'rgba(255,107,74,.9)'; const r = grow(z, 10, 1.7, 13, 2.6, 17, 6); dots(homeAt, r, i => homes[i].near); dots(told, r) }
    if (!place.live) { g.strokeStyle = '#3d6a72'; g.lineWidth = 1; g.setLineDash([3, 2]); for (const u of land) { path(u); g.stroke() } g.setLineDash([]) }
    const small = grow(z, ...SMALL), large = grow(z, 10, 0.7, 13, 1.1, 16, 1.5)
    each(sites.p, (x, y, i) => { if (!sites.open[i]) g.drawImage(doors[0], x - 13 * small, y - 16 * small, 26 * small, 32 * small) })
    g.fillStyle = '#fff'; g.strokeStyle = '#2fb7c9'; g.lineWidth = 4; each(notes, (x, y) => { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.stroke() })
    each(sites.p, (x, y, i) => { if (sites.open[i]) g.drawImage(doors[sites.open[i]], x - 13 * large, y - 32 * large, 26 * large, 32 * large) })
  }
}
const SMALL = map.getContainer().clientWidth < 700 ? [10, 0.24, 12, 0.36, 13, 0.7, 16, 1.2] : [10, 0.34, 12, 0.5, 13, 0.75, 16, 1.2] // waiting doors stay small until you come closer

function startFlat(on: { centre: (i: number) => void; report: (id: number) => void }) {
  const m = flat!
  const hit = (p: { x: number; y: number }, reach: number) => { // the nearest door or report under the finger; an open door wins
    let best: { d: number; go: () => void } | null = null; const chosen = new Set(view ? [...view.chosen, ...(view.mine ?? [])] : result?.plan.chosen)
    const look = (q: { x: number; y: number }, dy: number, d0: number, go: () => void) => { const d = Math.hypot(q.x - p.x, q.y - dy - p.y); if (d < reach && (!best || d + d0 < best.d)) best = { d: d + d0, go } }
    centres().forEach((c, i) => look(m.project(toLngLat(c.x, c.y)), chosen.has(i) ? 16 : 0, chosen.has(i) ? -8 : 0, () => on.centre(i))); state.reports.forEach(r => look(m.project(toLngLat(r.x, r.y)), 0, -4, () => on.report(r.id)))
    return best as { d: number; go: () => void } | null
  }
  m.on('load', async () => { await paintFlat(m); ready = true; showAll(0); drawPlan() })
  m.on('click', (e: { point: { x: number; y: number }; lngLat: { lng: number; lat: number } }) => { if (finish) return givePoint([e.lngLat.lng, e.lngLat.lat]); if (ready) hit(e.point, 22)?.go() })
  m.on('hover', (e: { point: { x: number; y: number } }) => { if (!finish) m.getCanvas().style.cursor = ready && hit(e.point, 14) ? 'pointer' : 'grab' })
}

export function startMap(on: { centre: (i: number) => void; report: (id: number) => void }) {
  const far = () => document.body.classList.toggle('far', map.getZoom() < 10.3)
  map.on('zoom', far)
  if (!gl) return startFlat(on)
  const map2 = gl
  gl.on('load', async () => {
    const water = await waterCanvas()
    for (const k of [0, 1, 2, 3]) map2.addImage(`d${k}`, door(k).getContext('2d')!.getImageData(0, 0, 52, 64), { pixelRatio: 2 })
    const add = (id: string, data: GeoJSON, extra = {}) => map2.addSource(id, { type: 'geojson', data, ...extra })
    add('unions', areas(unions.map(u => u.ring)))
    map2.addSource('water', { type: 'image', url: water.toDataURL(), coordinates: waterCorners }); map2.addSource('flood', { type: 'canvas', canvas: floodPicture, coordinates: waterCorners, animate: false })
    add('ponds', areas(drawnPonds)); const { url, coordinates } = homesPicture(); map2.addSource('homes-far', { type: 'image', url, coordinates })
    add('reach', reachRings()); add('centres', openDoors()); add('reports', reportDots()); add('told', toldHomes())
    const grow = (...stops: number[]): any => ['interpolate', ['exponential', 2], ['zoom'], ...stops]
    map2.addLayer({ id: 'land', type: 'fill', source: 'unions', paint: { 'fill-color': LAND } })
    map2.addLayer({ id: 'water', type: 'raster', source: 'water', paint: { 'raster-resampling': 'nearest', 'raster-fade-duration': 0, 'raster-brightness-min': place.live ? 0 : 0.28, 'raster-saturation': place.live ? 0 : 0.5 } })
    map2.addLayer({ id: 'ponds', type: 'fill', source: 'ponds', paint: { 'fill-color': '#2fb7c9' } })
    map2.addLayer({ id: 'homes-far', type: 'raster', source: 'homes-far', maxzoom: 12.5, paint: { 'raster-fade-duration': 0 } })
    map2.addLayer({ id: 'flood', type: 'raster', source: 'flood', layout: { visibility: 'none' }, paint: { 'raster-fade-duration': 0 } })
    map2.addLayer({ id: 'reach', type: 'fill', source: 'reach', paint: { 'fill-color': '#ffc45c', 'fill-opacity': 0.16 } })
    add('risk', points(homePoints.filter((_, i) => homes[i].near)), { maxzoom: 13, buffer: 4, tolerance: 0 })
    for (const l of ['risk', 'told']) map2.addLayer({ id: l, type: 'circle', source: l, layout: { visibility: risky ? 'visible' : 'none' }, paint: { 'circle-color': '#ff6b4a', 'circle-radius': grow(10, 1.7, 13, 2.6, 17, 6), 'circle-opacity': 0.9 } })
    if (!place.live) map2.addLayer({ id: 'borders', type: 'line', source: 'unions', paint: { 'line-color': '#3d6a72', 'line-width': 1, 'line-dasharray': [3, 2] } })
    map2.addLayer({ id: 'closed', type: 'symbol', source: 'centres', filter: ['==', ['get', 'open'], 0], layout: { 'icon-image': 'd0', 'icon-size': grow(...SMALL), 'icon-allow-overlap': true } })
    map2.addLayer({ id: 'reports', type: 'circle', source: 'reports', paint: { 'circle-color': '#fff', 'circle-stroke-color': '#2fb7c9', 'circle-stroke-width': 4, 'circle-radius': 6 } })
    map2.addLayer({ id: 'open', type: 'symbol', source: 'centres', filter: ['>', ['get', 'open'], 0], layout: { 'icon-image': ['concat', 'd', ['to-string', ['get', 'open']]], 'icon-size': grow(10, 0.7, 13, 1.1, 16, 1.5), 'icon-allow-overlap': true, 'icon-anchor': 'bottom' } })
    const nearHomes = () => {
      if (map2.getZoom() < 11.5) return
      map2.off('zoom', nearHomes)
      add('homes', points(homePoints), { maxzoom: 13, buffer: 4, tolerance: 0 })
      map2.addLayer({ id: 'homes', type: 'circle', source: 'homes', minzoom: 12.5, paint: { 'circle-color': '#ffd796', 'circle-radius': grow(12, 0.9, 13, 1.1, 17, 5), 'circle-opacity': 0.75 } }, 'reach')
    }
    map2.on('zoom', nearHomes)
    document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
    ready = true; showAll(0); far(); drawPlan()
  })
  map2.on('click', e => {
    if (finish) return givePoint([e.lngLat.lng, e.lngLat.lat])
    const { x, y } = e.point, near = (r: number) => map2.queryRenderedFeatures([[x - r, y - r], [x + r, y + r]], { layers: ['open', 'reports', 'closed'] })[0] // small doors are hard to hit on a phone
    const hit = ready ? near(2) ?? near(14) : null
    if (hit) hit.layer.id === 'reports' ? on.report(hit.properties.id) : on.centre(hit.properties.i)
  })
  for (const l of ['open', 'closed', 'reports']) {
    map2.on('mouseenter', l, () => { if (!finish) map2.getCanvas().style.cursor = 'pointer' })
    map2.on('mouseleave', l, () => { if (!finish) map2.getCanvas().style.cursor = '' })
  }
}
