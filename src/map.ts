import * as maplibregl from 'maplibre-gl'
import type { GeoJSON } from 'geojson'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { drawnPonds, homePoints, homes, nearMetres, toLngLat, unions, waterCorners, waterPicture, type LngLat } from './data'
import { centres, result, state } from './state'
import { DEFAULTS } from './solver'
import { place } from './places'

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

export const map = new maplibregl.Map({
  container: 'map', attributionControl: false, minZoom: 8.5, maxZoom: 17, center: [place.lon, place.lat], zoom: 10.5, dragRotate: false, pitchWithRotate: false,
  style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#06181f' } }] },
})
map.touchZoomRotate.disableRotation()
map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: place.live ? place.credit : `${place.credit} Hand-drawn water: © OpenStreetMap contributors, via Overture (ODbL). Children: WorldPop 2025 (CC BY 4.0). Water: contains modified Copernicus Sentinel data 2025-26.` }))
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')

/** 0 closed, 1 open in the plan, 2 the visitor's own pick, 3 both. */
export interface View { chosen: number[]; mine?: number[] }
let view: View | null = null
export const showView = (v: View | null) => { view = v; drawPlan() }

function door(kind: number): ImageData {
  const open = kind > 0, edge = ['#a9cdd0', '#fff3d6', '#54d6e6', '#54d6e6'][kind], fill = ['#12323c', '#ff6b4a', '#0d5866', '#ff6b4a'][kind]
  const c = document.createElement('canvas'); c.width = 52; c.height = 64
  const g = c.getContext('2d')!
  g.beginPath(); g.moveTo(8, 58); g.lineTo(8, 26); g.arc(26, 26, 18, Math.PI, 0); g.lineTo(44, 58); g.closePath()
  g.fillStyle = fill; g.fill(); g.lineWidth = kind > 1 ? 7 : 5; g.strokeStyle = edge; g.stroke()
  g.beginPath()
  if (open) { g.moveTo(17, 58); g.lineTo(17, 28); g.lineTo(32, 20); g.lineTo(32, 58); g.closePath(); g.fillStyle = '#ffd98a' }
  else { g.arc(35, 42, 3, 0, 7); g.fillStyle = edge }
  g.fill()
  return g.getImageData(0, 0, 52, 64)
}

const bounds = unions.flatMap(u => u.ring).reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds())
export const showAll = (duration = 900) => map.fitBounds(bounds, { padding: { top: map.getContainer().clientWidth > 700 ? 84 : 20, bottom: 24, left: 24, right: 24 }, duration })
export const flyTo = (x: number, y: number, zoom = 14.4) => map.flyTo({ center: toLngLat(x, y), zoom, offset: [0, 20] })

/** All homes as one picture for the wide view: tens of thousands of separate points take seconds to appear on a slow laptop. */
function homesPicture() {
  const w = bounds.getWest(), n = bounds.getNorth(), dx = bounds.getEast() - w, dy = n - bounds.getSouth()
  const c = document.createElement('canvas'); c.width = 1100; c.height = Math.round((1100 * dy) / (dx * Math.cos((place.lat * Math.PI) / 180)))
  const g = c.getContext('2d')!; g.fillStyle = 'rgba(255,214,150,.42)'
  for (const [lon, lat] of homePoints) g.fillRect(((lon - w) / dx) * c.width - 1, ((n - lat) / dy) * c.height - 1, 2, 2)
  const e = bounds.getEast(), s = bounds.getSouth()
  return { url: c.toDataURL(), coordinates: [[w, n], [e, n], [e, s], [w, s]] as [LngLat, LngLat, LngLat, LngLat] }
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
/** Show the homes that stand beside water, in red. */
export function showRisk(on: boolean) { risky = on; if (ready) for (const l of ['risk', 'told']) map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none') }
export function drawPlan() {
  if (!ready) return
  for (const [id, data] of [['centres', openDoors()], ['reach', reachRings()], ['reports', reportDots()], ['told', toldHomes()]] as const) (map.getSource(id) as maplibregl.GeoJSONSource).setData(data)
}
for (const u of unions) {
  if (!u.c) continue // a smaller island of an area that already has a label
  const el = document.createElement('div'); el.className = 'union'; el.textContent = u.name
  new maplibregl.Marker({ element: el }).setLngLat(u.c).addTo(map)
}

let pop: maplibregl.Popup | null = null
export function popup(x: number, y: number, html: string, wire?: (el: HTMLElement) => void) {
  pop?.remove()
  pop = new maplibregl.Popup({ offset: 18, maxWidth: '280px', focusAfterOpen: false }).setLngLat(toLngLat(x, y)).setHTML(html).addTo(map)
  wire?.(pop.getElement())
}
export const closePopup = () => pop?.remove()

/** Wait for one tap on the map. Resolves null if cancelled. */
let finish: ((p: LngLat | null) => void) | null = null
export function askForPoint(): Promise<LngLat | null> {
  finish?.(null); closePopup(); map.getCanvas().style.cursor = 'crosshair'
  return new Promise(ok => { finish = p => { finish = null; map.getCanvas().style.cursor = ''; ok(p) } })
}
export const givePoint = (p: LngLat | null) => finish?.(p)
export const isPlacing = () => finish !== null

export function startMap(on: { centre: (i: number) => void; report: (id: number) => void }) {
  const far = () => document.body.classList.toggle('far', map.getZoom() < 10.3)
  map.on('zoom', far)
  map.on('load', () => {
    for (const k of [0, 1, 2, 3]) map.addImage(`d${k}`, door(k), { pixelRatio: 2 })
    const add = (id: string, data: GeoJSON, extra = {}) => map.addSource(id, { type: 'geojson', data, ...extra })
    add('unions', areas(unions.map(u => u.ring)))
    map.addSource('water', { type: 'image', url: waterPicture, coordinates: waterCorners })
    add('ponds', areas(drawnPonds)); map.addSource('homes-far', { type: 'image', ...homesPicture() })
    add('reach', reachRings()); add('centres', openDoors()); add('reports', reportDots()); add('told', toldHomes())
    const grow = (...stops: number[]): any => ['interpolate', ['exponential', 2], ['zoom'], ...stops]
    map.addLayer({ id: 'land', type: 'fill', source: 'unions', paint: { 'fill-color': '#0c2a33' } })
    map.addLayer({ id: 'water', type: 'raster', source: 'water', paint: { 'raster-resampling': 'nearest', 'raster-fade-duration': 0, 'raster-brightness-min': place.live ? 0 : 0.28, 'raster-saturation': place.live ? 0 : 0.5 } })
    map.addLayer({ id: 'ponds', type: 'fill', source: 'ponds', paint: { 'fill-color': '#2fb7c9' } })
    map.addLayer({ id: 'homes-far', type: 'raster', source: 'homes-far', maxzoom: 12.5, paint: { 'raster-fade-duration': 0 } })
    map.addLayer({ id: 'reach', type: 'fill', source: 'reach', paint: { 'fill-color': '#ffc45c', 'fill-opacity': 0.16 } })
    add('risk', points(homePoints.filter((_, i) => homes[i].near)), { maxzoom: 13, buffer: 4, tolerance: 0 })
    for (const l of ['risk', 'told']) map.addLayer({ id: l, type: 'circle', source: l, layout: { visibility: risky ? 'visible' : 'none' }, paint: { 'circle-color': '#ff6b4a', 'circle-radius': grow(10, 1.7, 13, 2.6, 17, 6), 'circle-opacity': 0.9 } })
    map.addLayer({ id: 'borders', type: 'line', source: 'unions', paint: { 'line-color': '#3d6a72', 'line-width': 1, 'line-dasharray': [3, 2] } })
    map.addLayer({ id: 'closed', type: 'symbol', source: 'centres', filter: ['==', ['get', 'open'], 0], layout: { 'icon-image': 'd0', 'icon-size': grow(10, 0.42, 13, 0.8, 16, 1.2), 'icon-allow-overlap': true } })
    map.addLayer({ id: 'reports', type: 'circle', source: 'reports', paint: { 'circle-color': '#fff', 'circle-stroke-color': '#2fb7c9', 'circle-stroke-width': 4, 'circle-radius': 6 } })
    map.addLayer({ id: 'open', type: 'symbol', source: 'centres', filter: ['>', ['get', 'open'], 0], layout: { 'icon-image': ['concat', 'd', ['to-string', ['get', 'open']]], 'icon-size': grow(10, 0.7, 13, 1.1, 16, 1.5), 'icon-allow-overlap': true, 'icon-anchor': 'bottom' } })
    const nearHomes = () => {
      if (map.getZoom() < 11.5) return
      map.off('zoom', nearHomes)
      add('homes', points(homePoints), { maxzoom: 13, buffer: 4, tolerance: 0 })
      map.addLayer({ id: 'homes', type: 'circle', source: 'homes', minzoom: 12.5, paint: { 'circle-color': '#ffd796', 'circle-radius': grow(12, 0.9, 13, 1.1, 17, 5), 'circle-opacity': 0.75 } }, 'reach')
    }
    map.on('zoom', nearHomes)
    document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
    ready = true; showAll(0); far(); drawPlan()
  })
  map.on('click', e => {
    if (finish) return givePoint([e.lngLat.lng, e.lngLat.lat])
    const { x, y } = e.point, near = (r: number) => map.queryRenderedFeatures([[x - r, y - r], [x + r, y + r]], { layers: ['open', 'reports', 'closed'] })[0] // small doors are hard to hit on a phone
    const hit = ready ? near(2) ?? near(14) : null
    if (hit) hit.layer.id === 'reports' ? on.report(hit.properties.id) : on.centre(hit.properties.i)
  })
  for (const l of ['open', 'closed', 'reports']) {
    map.on('mouseenter', l, () => { if (!finish) map.getCanvas().style.cursor = 'pointer' })
    map.on('mouseleave', l, () => { if (!finish) map.getCanvas().style.cursor = '' })
  }
}
