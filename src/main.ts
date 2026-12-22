import '@fontsource/baloo-da-2/600.css'
import '@fontsource/baloo-da-2/700.css'
import '@fontsource/hind-siliguri/400.css'
import '@fontsource/hind-siliguri/600.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import './style.css'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { buildProblem, DEFAULTS, evenSpread, solve, type Cell, type Centre, type Plan, type Problem } from './solver'
import { applyReports, type Home, type Report } from './reports'
import { digits, place as named, tr, type Key, type Lang } from './i18n'
import { record } from './audio'
import type { Hazard } from '../server/extract'
import saved from './saved.json'

maplibregl.setWorkerUrl(workerUrl)
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
type Saved = Report & { summary_en: string; summary_bn: string; example?: boolean }

let lang: Lang = new URLSearchParams(location.search).get('lang') === 'bn' ? 'bn' : 'en'
const t = (k: Key, v?: Record<string, string | number>) => esc(tr(k, lang, v))
const num = (n: number) => digits(Math.round(n), lang)

const [D, H, W] = await Promise.all(['sherpur', 'homes', 'water'].map(f => fetch(`/data/${f}.json`).then(r => r.json())))
const base: Cell[] = D.cells.map((c: number[]) => ({ x: c[0], y: c[1], near: c[2], other: c[3] }))
const centres: Centre[] = D.centres.map((c: any) => ({ id: c.id, x: c.x, y: c.y, area: D.unions[c.u].name }))
const toLL = (x: number, y: number): [number, number] => [D.origin[0] + x / D.kx, D.origin[1] + y / D.ky]
const toXY = (lon: number, lat: number) => ({ x: (lon - D.origin[0]) * D.kx, y: (lat - D.origin[1]) * D.ky })
const homes: Home[] = H.map((h: number[]) => ({ ...toXY(h[0], h[1]), cell: h[2], near: !!h[3] }))

let k = 20, fair = true, reports: Saved[] = [], plan: Plan, prob: Problem, evenNear = 0, evenWalk = 0
let pending: Hazard | null = null, message = '', busy = false, fromSaved = false, recorder: Awaited<ReturnType<typeof record>> | null = null, placing = false
const cap = () => (fair ? Math.max(2, Math.ceil(k * 0.15)) : Infinity)

function compute() {
  prob = buildProblem(applyReports(base, homes, reports, D.nearMetres), centres, { ...DEFAULTS, k, areaCap: cap() })
  plan = solve(prob)
  const e = Array.from({ length: 40 }, (_, i) => evenSpread(prob, i + 1))
  evenNear = e.reduce((s, p) => s + p.near, 0) / e.length; evenWalk = e.reduce((s, p) => s + p.meanWalk, 0) / e.length
}
const pts = (a: [number, number][], props?: (i: number) => object) => ({ type: 'FeatureCollection' as const, features: a.map((c, i) => ({ type: 'Feature' as const, properties: props?.(i) ?? {}, geometry: { type: 'Point' as const, coordinates: c } })) })
const centreData = () => { const on = new Set(plan.chosen); return pts(centres.map(c => toLL(c.x, c.y)), i => ({ i, open: on.has(i) ? 1 : 0 })) }
const reportData = () => pts(reports.map(r => toLL(r.x, r.y)))
const reachData = () => ({ type: 'FeatureCollection' as const, features: plan.chosen.map(i => { const r = DEFAULTS.maxWalk / DEFAULTS.detour; return { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [Array.from({ length: 49 }, (_, a) => toLL(centres[i].x + r * Math.cos(a * Math.PI / 24), centres[i].y + r * Math.sin(a * Math.PI / 24)))] } } }) })

compute()
$('#app').innerHTML = `<main><div id="map" role="application" aria-label="Map of Sherpur Sadar"></div><div id="legend"></div><aside id="panel"></aside></main><div id="intro"></div><div id="sheet" hidden></div><div id="toast" role="status"></div><section id="print"></section>`

const map = new maplibregl.Map({
  container: 'map', attributionControl: false, maxZoom: 17, minZoom: 9.5, center: [90.01, 25.0], zoom: 11,
  style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#dfe8dc' } }] },
})
map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Homes: Microsoft (ODbL). Children: WorldPop 2025 (CC BY 4.0). Unions: geoBoundaries, BBS, OCHA (CC BY 3.0 IGO). Water: contains modified Copernicus Sentinel data 2025-26.' }))
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')

/** The closed and open doors, drawn once as map icons. */
function door(open: boolean): ImageData {
  const c = document.createElement('canvas'); c.width = 52; c.height = 64; const g = c.getContext('2d')!
  const arch = () => { g.beginPath(); g.moveTo(8, 58); g.lineTo(8, 26); g.arc(26, 26, 18, Math.PI, 0); g.lineTo(44, 58); g.closePath() }
  arch(); g.fillStyle = open ? '#c8371f' : '#f6f8f3'; g.fill(); g.lineWidth = 5; g.strokeStyle = open ? '#fff' : '#5d7470'; g.stroke()
  if (open) { g.beginPath(); g.moveTo(17, 58); g.lineTo(17, 28); g.lineTo(32, 20); g.lineTo(32, 58); g.closePath(); g.fillStyle = '#ffd98a'; g.fill() }
  else { g.beginPath(); g.arc(35, 42, 3, 0, 7); g.fillStyle = '#5d7470'; g.fill() }
  return g.getImageData(0, 0, 52, 64)
}
const bounds = D.unions.flatMap((u: any) => u.ring).reduce((b: maplibregl.LngLatBounds, p: [number, number]) => b.extend(p), new maplibregl.LngLatBounds())
const fit = (ms = 0) => map.fitBounds(bounds, { padding: 28, duration: ms })

const labels = () => document.body.classList.toggle('far', map.getZoom() < 10.3)
map.on('zoom', labels)
map.on('load', () => {
  map.addImage('open', door(true), { pixelRatio: 2 }); map.addImage('closed', door(false), { pixelRatio: 2 })
  const src = (id: string, data: any) => map.addSource(id, { type: 'geojson', data })
  src('unions', { type: 'FeatureCollection', features: D.unions.map((u: any) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...u.ring, u.ring[0]]] } })) })
  src('water', pts(W)); src('homes', pts(H.map((h: number[]) => [h[0], h[1]]))); src('reach', reachData()); src('centres', centreData()); src('reports', reportData())
  const zoom = (...s: number[]): any => ['interpolate', ['exponential', 2], ['zoom'], ...s]
  map.addLayer({ id: 'land', type: 'fill', source: 'unions', paint: { 'fill-color': '#f1f5ec' } })
  map.addLayer({ id: 'water', type: 'circle', source: 'water', paint: { 'circle-color': '#1d7280', 'circle-radius': zoom(10, 0.7, 13, 1.1, 17, 7), 'circle-opacity': 0.85 } })
  map.addLayer({ id: 'homes', type: 'circle', source: 'homes', paint: { 'circle-color': '#8d8a6d', 'circle-radius': zoom(10, 0.5, 13, 1.1, 17, 5), 'circle-opacity': 0.75 } })
  map.addLayer({ id: 'reach', type: 'fill', source: 'reach', paint: { 'fill-color': '#ffbf47', 'fill-opacity': 0.42 } })
  map.addLayer({ id: 'borders', type: 'line', source: 'unions', paint: { 'line-color': '#5d7470', 'line-width': 1, 'line-dasharray': [3, 2] } })
  map.addLayer({ id: 'reports', type: 'circle', source: 'reports', paint: { 'circle-color': '#fff', 'circle-stroke-color': '#0b4d5a', 'circle-stroke-width': 4, 'circle-radius': 6 } })
  map.addLayer({ id: 'closed', type: 'symbol', source: 'centres', filter: ['==', ['get', 'open'], 0], layout: { 'icon-image': 'closed', 'icon-size': zoom(10, 0.34, 13, 0.7, 16, 1.1), 'icon-allow-overlap': true } })
  map.addLayer({ id: 'open', type: 'symbol', source: 'centres', filter: ['==', ['get', 'open'], 1], layout: { 'icon-image': 'open', 'icon-size': zoom(10, 0.7, 13, 1.1, 16, 1.5), 'icon-allow-overlap': true, 'icon-anchor': 'bottom' } })
  for (const u of D.unions) { const el = document.createElement('div'); el.className = 'union'; el.dataset.n = u.name; el.textContent = named(u.name, lang); new maplibregl.Marker({ element: el }).setLngLat(u.c).addTo(map) }
  fit(); document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
  map.on('click', e => { if (placing) place(e.lngLat.lng, e.lngLat.lat) })
  for (const l of ['open', 'closed']) {
    map.on('click', l, e => { if (!placing) popup(e.features![0].properties.i) })
    map.on('mouseenter', l, () => { if (!placing) map.getCanvas().style.cursor = 'pointer' }); map.on('mouseleave', l, () => { if (!placing) map.getCanvas().style.cursor = '' })
  }
})

const reason = (c: Plan['perCentre'][0]) => t('why', { p: Math.round(c.places), n: Math.round(c.near), w: Math.round(c.meanWalk), r: Math.round(c.reachable) })
let pop: maplibregl.Popup | null = null
function popup(i: number) {
  const on = plan.chosen.indexOf(i), c = centres[i]; pop?.remove()
  pop = new maplibregl.Popup({ offset: 18, maxWidth: '260px' }).setLngLat(toLL(c.x, c.y)).setHTML(`<b>${esc(named(c.id, lang))}</b><p>${on >= 0 ? reason(plan.perCentre[on]) : t('legClosed')}</p>`).addTo(map)
}
const rankOf = (i: number) => { const v = prob.pairs.map((l, j) => [solveOne(j), j] as const).sort((a, b) => b[0] - a[0]); return v.findIndex(x => x[1] === i) + 1 }
function solveOne(j: number) { let room = prob.opt.capacity, v = 0; for (const q of [...prob.pairs[j]].sort((a, b) => b.value - a.value)) { const n = Math.min(room, q.near ? prob.cells[q.cell].near : prob.cells[q.cell].other); v += n * q.value; room -= n; if (room <= 0) break } return v }

function paint() {
  document.documentElement.lang = lang
  document.querySelectorAll<HTMLElement>('.union').forEach(e => { e.textContent = named(e.dataset.n!, lang) })
  const max = Math.max(plan.places, 1), order = plan.perCentre.map((c, s) => ({ c, i: plan.chosen[s] })).sort((a, b) => b.c.near - a.c.near)
  $('#panel').innerHTML = `
  <header><h1>${t('name')}</h1><button class="lang" id="lang">${lang === 'en' ? 'বাংলা' : 'English'}</button></header>
  <section class="ask"><label for="k"><span>${t('reopen')}</span> <output id="kout">${num(k)}</output> <span>${t('centres')}</span></label>
    <input id="k" type="range" min="1" max="60" value="${k}"><p class="sub">${t('of')}</p></section>
  <section class="result"><div class="bars">
      <div><span>${t('plan')}</span><i style="--w:${plan.near / max}" class="ours"></i><b>${num(plan.near)}</b></div>
      <div><span>${t('even')}</span><i style="--w:${evenNear / max}"></i><b>${num(evenNear)}</b></div></div>
    <p><strong>${t('toWater')}</strong> (${num(plan.places)} ${t('placesTotal')}).</p><p class="sub">${t('walkCost', { a: Math.round(plan.meanWalk), b: Math.round(evenWalk) })}</p>
    <label class="fair"><input type="checkbox" id="fair" ${fair ? 'checked' : ''}> ${t('fair')}<small>${fair ? t('fairNote', { n: cap() }) : ''}</small></label></section>
  <section class="tell"><p>${t('reportLead')}</p><button class="primary" id="report">${t('report')}</button>
    <div class="row"><button class="link" id="sample" ${reports.some(r => r.example) ? 'hidden' : ''}>${t('sample')}</button>${reports.length ? `<button class="link" id="clear">${t('clear')} (${num(reports.length)})</button>` : ''}</div>
    ${reports.some(r => r.example) ? `<p class="sub">${t('sampleNote')}</p>` : ''}</section>
  <section><h2>${t('first')}</h2><ol class="list">${order.map(({ c, i }) => `<li><button data-i="${i}"><b>${esc(named(c.id, lang))}</b><span>${reason(c)}</span></button></li>`).join('')}</ol>
    <button class="link" id="printbtn">${t('print')}</button></section>
  <section class="unknown"><h2>${t('unknown')}</h2><ul>${(['u1', 'u2', 'u3', 'u4', 'u5'] as Key[]).map(u => `<li>${t(u)}</li>`).join('')}</ul><p class="who">${t('who')}</p></section>`
  $('#legend').innerHTML = `<span><i class="l-open"></i>${t('legOpen')}</span><span><i class="l-closed"></i>${t('legClosed')}</span><span><i class="l-water"></i>${t('legWater')}</span><span><i class="l-home"></i>${t('legHome')}</span>${reports.length ? `<span><i class="l-rep"></i>${t('legReport')}</span>` : ''}`
  $('#print').innerHTML = `<h1>${t('first')}: ${num(k)}</h1><p>Sherpur Sadar. ${t('u1')}</p><ol>${order.map(({ c }) => `<li><b>${esc(named(c.id, lang))}</b> ${reason(c)}</li>`).join('')}</ol><p>${t('u2')} ${t('who')}</p>`
  $('#k').oninput = e => { k = +(e.target as HTMLInputElement).value; $('#kout').textContent = num(k); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => update(true)) }
  $('#fair').onchange = () => { fair = !fair; update() }
  $('#lang').onclick = () => { lang = lang === 'en' ? 'bn' : 'en'; paint(); if ($('#intro').innerHTML) intro() }
  $('#report').onclick = () => { pending = null; message = ''; sheet() }
  $('#sample').onclick = samples; if (reports.length) $('#clear').onclick = () => { reports = []; toast(''); update() }
  $('#printbtn').onclick = () => print()
  document.querySelectorAll<HTMLButtonElement>('.list button').forEach(b => { b.onclick = () => { const i = +b.dataset.i!; map.flyTo({ center: toLL(centres[i].x, centres[i].y), zoom: 14.5 }); popup(i) } })
}
let raf = 0
function update(keepFocus = false) {
  compute(); const top = $('#panel').scrollTop; paint(); $('#panel').scrollTop = top; if (keepFocus) $('#k').focus()
  for (const [id, f] of [['centres', centreData], ['reach', reachData], ['reports', reportData]] as const) (map.getSource(id) as maplibregl.GeoJSONSource | undefined)?.setData(f() as any)
}
let fade = 0
function toast(s: string) {
  clearTimeout(fade); if (s) $('#toast').textContent = s
  $('#toast').classList.toggle('on', !!s)
  if (s && !placing) fade = window.setTimeout(() => $('#toast').classList.remove('on'), 12000)
}

function sheet() {
  const el = $('#sheet'); el.hidden = false
  const v = (x: unknown) => x === null || x === undefined || x === 'unknown' ? `<em>${t('notSaid')}</em>` : esc(digits(String(x), lang))
  el.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="${t('report')}"><button class="x" id="x" aria-label="${t('close')}">×</button>${pending ? `
    <h2>${t('check')}</h2><p class="heard" lang="bn">“${esc(pending.heard)}”</p>${fromSaved ? `<p class="warn">${t('saved')}</p>` : ''}
    <dl><dt>${t('kind')}</dt><dd>${pending.hazard ? t(pending.hazard as Key) : v(null)}</dd><dt>${t('dist')}</dt><dd>${pending.distance_m !== null ? v(pending.distance_m + ' m') : v(pending.distance_words)}</dd>
    <dt>${t('fence')}</dt><dd>${pending.fenced === 'unknown' ? v(null) : t(pending.fenced)}</dd><dt>${t('kids')}</dt><dd>${v(pending.children_nearby)}</dd></dl>
    ${pending.ask_next ? `<p class="next" lang="bn">${esc(pending.ask_next)}</p>` : ''}<div class="row"><button class="primary" id="ok">${t('confirm')}</button><button class="link" id="again">${t('again')}</button></div>` : `
    <h2>${t('report')}</h2><p>${t('reportLead')}</p>${message ? `<p class="warn">${esc(message)}</p>` : ''}
    ${busy ? `<p class="busy">${t('reading')}</p>` : `<button class="mic ${recorder ? 'on' : ''}" id="mic">${recorder ? t('stop') : t('speak')}</button>
    <label class="typed">${t('type')}<textarea id="txt" rows="3" maxlength="1500" placeholder="${t('placeholder')}"></textarea></label><button class="primary" id="go">${t('read')}</button>
    <div class="ex"><span>${t('tryOne')}</span>${saved.map((s, i) => `<button data-e="${i}" lang="bn">${esc(s.note)}</button>`).join('')}</div>`}<p class="sub">${t('privacy')}</p>`}</div>`
  $('#x').onclick = shut
  if (pending) { $('#again').onclick = () => { pending = null; sheet() }; $('#ok').onclick = () => { el.hidden = true; placing = true; map.getCanvas().style.cursor = 'crosshair'; toast(tr('tap', lang)); if (map.getZoom() < 13.5) map.flyTo({ center: map.getCenter(), zoom: 13.5 }) } }
  else if (!busy) {
    $('#go').onclick = () => { const s = $<HTMLTextAreaElement>('#txt').value.trim(); if (s) void send({ text: s }) }
    document.querySelectorAll<HTMLButtonElement>('.ex button').forEach(b => { b.onclick = () => void send({ text: saved[+b.dataset.e!].note }, saved[+b.dataset.e!].hazard as Hazard) })
    $('#mic').onclick = async () => {
      if (recorder) { recorder.stop(); return }
      try { recorder = await record() } catch { message = tr('mic', lang); sheet(); return }
      sheet(); try { const audio = await recorder.done; recorder = null; await send({ audio }) } catch { recorder = null; message = tr('mic', lang); sheet() }
    }
  }
}
function shut() { recorder?.stop(); recorder = null; $('#sheet').hidden = true; pending = null }
async function send(body: object, fallback?: Hazard) {
  busy = true; message = ''; fromSaved = false; sheet()
  try {
    const r = await fetch('/api/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json()
    if (!r.ok) throw new Error(j.error); pending = j.hazard
  } catch (e: any) { if (fallback) { pending = fallback; fromSaved = true } else message = e.message }
  busy = false; if (pending && !pending.is_report) { pending = null; message = tr('notReport', lang) }
  sheet()
}
function place(lon: number, lat: number) {
  placing = false; map.getCanvas().style.cursor = ''
  const h = pending!, p = toXY(lon, lat), before = new Set(plan.chosen), near0 = prob.cells.reduce((s, c) => s + c.near, 0)
  const reach = DEFAULTS.maxWalk / DEFAULTS.detour
  const c = centres.map((q, i) => ({ i, d: Math.hypot(q.x - p.x, q.y - p.y) })).filter(q => q.d <= reach).sort((a, b) => a.d - b.d)[0], r0 = c ? rankOf(c.i) : 0
  reports = [...reports, { ...p, fenced: h.fenced, children: h.children_nearby, summary_en: h.summary_en, summary_bn: h.summary_bn }]; pending = null; update()
  if (h.fenced === 'yes') return toast(tr('fencedAdded', lang))
  const gained = prob.cells.reduce((s, q) => s + q.near, 0) - near0, inn = plan.chosen.filter(i => !before.has(i)), out = [...before].filter(i => !plan.chosen.includes(i))
  toast(tr('added', lang, { n: Math.round(gained) }) + ' ' + (inn.length ? tr('changed', lang, { a: inn.map(i => named(centres[i].id, lang)).join(', '), b: out.map(i => named(centres[i].id, lang)).join(', ') }) : c ? tr('same', lang, { c: named(centres[c.i].id, lang), x: r0, y: rankOf(c.i) }) : tr('noCentre', lang)))
}
/** Twelve made-up reports around one closed centre, to show the plan responding. */
function samples() {
  const before = new Set(plan.chosen), reach = DEFAULTS.maxWalk / DEFAULTS.detour
  const pick = centres.map((c, i) => ({ i, c, n: homes.filter(h => !h.near && Math.hypot(h.x - c.x, h.y - c.y) < reach * 0.7).length })).filter(q => !before.has(q.i)).sort((a, b) => b.n - a.n)[0]
  const near = homes.filter(h => !h.near && h.cell >= 0 && Math.hypot(h.x - pick.c.x, h.y - pick.c.y) < reach * 0.7), step = Math.max(1, Math.floor(near.length / 12))
  reports = [...reports, ...near.filter((_, i) => i % step === 0).slice(0, 12).map(h => ({ x: h.x + 12, y: h.y - 9, fenced: 'no' as const, children: 2, summary_en: 'Example', summary_bn: 'উদাহরণ', example: true }))]
  update(); map.flyTo({ center: toLL(pick.c.x, pick.c.y), zoom: 14.3 })
  const inn = plan.chosen.filter(i => !before.has(i)), out = [...before].filter(i => !plan.chosen.includes(i))
  toast(inn.length ? tr('changed', lang, { a: inn.map(i => named(centres[i].id, lang)).join(', '), b: out.map(i => named(centres[i].id, lang)).join(', ') }) : tr('same', lang, { c: named(pick.c.id, lang), x: '-', y: rankOf(pick.i) }))
}
function intro() {
  $('#intro').innerHTML = `<div><svg class="clock" viewBox="0 0 120 120" aria-hidden="true"><path d="M60 60 L10 60 A50 50 0 0 1 85 16.7 Z"/><circle cx="60" cy="60" r="50"/>${Array.from({ length: 12 }, (_, i) => `<line x1="60" y1="13" x2="60" y2="19" transform="rotate(${i * 30} 60 60)"/>`).join('')}<line class="hand" x1="60" y1="60" x2="60" y2="24"/></svg>
  <h1>${t('introA')}</h1><p>${t('introB')}</p><p>${t('introC')}</p><p class="q">${t('introQ')}</p><button class="primary" id="start">${t('start')}</button> <button class="link" id="lang2">${lang === 'en' ? 'বাংলা' : 'English'}</button>
  <p class="src">${t('sources')}: <a href="https://injepijournal.biomedcentral.com/articles/10.1186/s40621-021-00351-9" target="_blank" rel="noopener">Injury Epidemiology 2021</a>, <a href="https://www.thedailystar.net/news/bangladesh/news/childrens-drowning-risk-grows-care-centres-remain-shut-4224186" target="_blank" rel="noopener">The Daily Star, 15 July 2026</a></p></div>`
  $('#start').onclick = () => { $('#intro').classList.add('gone'); setTimeout(() => { $('#intro').innerHTML = '' }, 600) }
  $('#lang2').onclick = () => $('#lang').click()
}
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#sheet').hidden) shut(); placing = false; map.getCanvas().style.cursor = ''; toast('') } })
paint(); if (!new URLSearchParams(location.search).has('map')) intro()
