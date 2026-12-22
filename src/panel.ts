import { parseCentres, toCsv } from './csv'
import { toLngLat, toXY, unionAt } from './data'
import { closePopup, flyTo, popup, showAll } from './map'
import { place } from './places'
import type { CentreResult } from './solver'
import { centres, even, firm, maxBudget, replan, result, save, state, unionLimit } from './state'
import { $, download, esc, num, say, t, toast } from './ui'
import type { Key } from './words'

const reason = (c: CentreResult) => t('why', { p: Math.round(c.places), n: Math.round(c.near), w: Math.round(c.meanWalk), r: Math.round(c.reachable) })
const FIRM = 7 // of 9 versions

export interface Actions { report: () => void; examples: () => void }

/** Build the panel once; refresh() then fills in numbers without losing focus. */
export function buildPanel(act: Actions) {
  $('#panel').innerHTML = `
  <header><h1>${t('name')}</h1><a class="link" href="/">${t('change')}</a></header>
  <p class="story"><b>${esc(place.name)}, ${esc(place.country)}.</b> ${esc(place.story)} <a href="${place.url}" target="_blank" rel="noopener">${esc(place.source)}</a></p>
  <section class="ask"><label for="k"><span>${t('open')}</span> <output id="kout"></output> <span>${t('centres')}</span></label>
    <input id="k" type="range" min="1"><p class="sub" id="of"></p></section>
  <section class="result" aria-live="polite">
    <div class="bars"><div><span>${t('plan')}</span><i class="ours" id="b1"></i><b id="n1"></b></div><div><span>${t('even')}</span><i id="b2"></i><b id="n2"></b></div></div>
    <p><strong>${t('toWater')}</strong> <span id="total"></span></p><p class="sub" id="walk"></p>
    <label class="check"><input type="checkbox" id="fair"> ${t('fair', { a: place.area })}<small id="fairNote"></small></label></section>
  <section class="tell"><p>${t('reportLead')}</p><button class="primary" id="report">${t('report')}</button>
    <div class="row"><button class="link" id="sample">${t('sample')}</button><button class="link" id="clear"></button></div><p class="sub" id="sampleNote">${t('sampleNote')}</p></section>
  <section id="yours"></section>
  <section><h2>${t('first')}</h2><p class="sub">${t('firmNote')}</p><ol class="list" id="list"></ol><h3>${t('nextUp')}</h3><ol class="list" id="nextList"></ol>
    <div class="row"><button class="link" id="printbtn">${t('print')}</button><button class="link" id="csv">${t('exportCsv')}</button></div></section>
  <section><h2>${t('own')}</h2><p>${t('ownLead')}</p><label class="file">${t('pickFile')}<input type="file" id="file" accept=".csv,text/csv"></label>
    <div class="row"><button class="link" id="template">${t('template')}</button><button class="link" id="demo">${t('backDemo')}</button></div><p id="fileNote" class="warn" role="status" hidden></p></section>
  <section class="unknown"><h2>${t('unknown')}</h2><ul><li id="u1"></li>${(['u2', 'u3', 'u4', 'u5'] as Key[]).map(k => `<li>${t(k)}</li>`).join('')}</ul><p class="who">${t('who')}</p><p class="sub">${t('kept')}</p></section>`

  const slider = $<HTMLInputElement>('#k')
  slider.oninput = () => { state.k = +slider.value; $('#kout').textContent = num(state.k); void replan() }
  $<HTMLInputElement>('#fair').onchange = () => { state.fair = !state.fair; void replan() }
  $('#report').onclick = act.report; $('#sample').onclick = act.examples
  $('#clear').onclick = () => { state.reports = []; closePopup(); toast(''); void replan() }
  $('#printbtn').onclick = () => print(); $('#csv').onclick = exportPlan
  $('#template').onclick = () => download('centres.csv', toCsv([['name', 'lat', 'lon'], ...centres().map(c => { const [lon, lat] = toLngLat(c.x, c.y); return [c.id, +lat.toFixed(6), +lon.toFixed(6)] })]))
  $('#demo').onclick = () => { useCentres(null); $('#fileNote').hidden = true }
  $<HTMLInputElement>('#file').onchange = e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) void f.text().then(loadOwn); (e.target as HTMLInputElement).value = '' }
  $('#panel').onclick = e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-centre],[data-undo]')
    if (el?.dataset.undo) decide(el.dataset.undo, null)
    else if (el?.dataset.centre) { const i = +el.dataset.centre, c = centres()[i]; flyTo(c.x, c.y); showCentre(i) }
  }
  refresh()
}

function firmTag(i: number) {
  if (!firm) return ''
  return `<em class="${firm[i] >= FIRM ? 'firm' : 'close'}">${t(firm[i] >= FIRM ? 'firm' : 'close9', { n: firm[i] })}</em>`
}
const chosenBy = (id: string) => (state.must.includes(id) ? 'must' : state.never.includes(id) ? 'never' : null)

export function refresh() {
  if (!result || !$('#k')) return
  const { plan, ranks } = result, list = centres(), scale = Math.max(plan.places, 1)
  const slider = $<HTMLInputElement>('#k'); slider.max = String(maxBudget()); slider.value = String(state.k)
  $('#kout').textContent = num(state.k); $('#of').textContent = say('of', { n: list.length, p: place.name })
  $('#b1').style.setProperty('--w', String(plan.near / scale)); $('#b2').style.setProperty('--w', String(even.near / scale))
  $('#n1').textContent = num(plan.near); $('#n2').textContent = num(even.near)
  $('#total').textContent = `(${num(plan.places)} ${say('placesTotal')})`
  $('#walk').textContent = say('walkCost', { a: Math.round(plan.meanWalk), b: Math.round(even.walk) })
  $<HTMLInputElement>('#fair').checked = state.fair; $('#fairNote').textContent = state.fair ? say('fairNote', { a: place.area, n: unionLimit() }) : ''
  $('#sample').hidden = state.reports.some(r => r.example); $('#sampleNote').hidden = !$('#sample').hidden
  $('#clear').hidden = !state.reports.length; $('#clear').textContent = `${say('clear')} (${num(state.reports.length)})`
  $('#u1').textContent = say(state.own ? 'u1own' : 'u1'); $('#demo').hidden = !state.own

  const rows = plan.perCentre.map((c, s) => ({ c, i: plan.chosen[s] })).sort((a, b) => b.c.near - a.c.near || b.c.places - a.c.places)
  $('#list').innerHTML = rows.map(({ c, i }) => `<li><button data-centre="${i}"><b>${esc(c.id)}</b><span>${reason(c)}</span>${state.must.includes(c.id) ? `<em class="mine">${t('mustTag')}</em>` : firmTag(i)}</button></li>`).join('')
  const waiting = list.map((_, i) => i).filter(i => !plan.chosen.includes(i) && !state.never.includes(list[i].id)).sort((a, b) => (firm ? firm[b] - firm[a] : 0) || ranks[a] - ranks[b]).slice(0, 5)
  $('#nextList').innerHTML = waiting.map(i => `<li><button data-centre="${i}"><b>${esc(list[i].id)}</b>${firmTag(i)}</button></li>`).join('')
  const mine = [...state.must, ...state.never].filter(id => list.some(c => c.id === id))
  $('#yours').hidden = !mine.length
  $('#yours').innerHTML = `<h2>${t('yourSay')}</h2><ul class="mine-list">${mine.map(id => `<li><b>${esc(id)}</b> <span>${t(chosenBy(id) === 'must' ? 'mustTag' : 'neverTag')}</span><button class="link" data-undo="${esc(id)}">${t('undo')}</button></li>`).join('')}</ul>`
  $('#print').innerHTML = `<h1>${t('first')}: ${num(plan.chosen.length)}</h1><p>${t(state.own ? 'u1own' : 'u1')}</p><ol>${rows.map(({ c, i }) => `<li><b>${esc(c.id)}</b> ${reason(c)} ${firmTag(i)}</li>`).join('')}</ol><p>${t('u2')}</p><p>${t('who')}</p>`
}

function decide(id: string, to: 'must' | 'never' | null) {
  state.must = state.must.filter(x => x !== id); state.never = state.never.filter(x => x !== id)
  if (to) state[to].push(id)
  closePopup(); void replan()
}
export function showCentre(i: number) {
  if (!result) return
  const c = centres()[i], s = result.plan.chosen.indexOf(i), by = chosenBy(c.id)
  const words = s >= 0 ? reason(result.plan.perCentre[s]) : by === 'never' ? t('neverTag') : t('legClosed')
  popup(c.x, c.y, `<b>${esc(c.id)}</b><p>${words}</p>${by === 'must' ? `<p>${t('mustTag')}</p>` : ''}<div class="row">${by ? `<button data-d="">${t('auto')}</button>` : `<button data-d="must">${t('must')}</button><button data-d="never">${t('never')}</button>`}</div>`,
    el => el.querySelectorAll<HTMLButtonElement>('[data-d]').forEach(b => { b.onclick = () => decide(c.id, (b.dataset.d || null) as 'must' | 'never' | null) }))
}

function useCentres(own: typeof state.own) {
  state.own = own; state.must = []; state.never = []; state.k = Math.min(state.k, maxBudget())
  save(); closePopup(); showAll(); void replan()
}
export function loadOwn(text: string) {
  const { rows, problems } = parseCentres(text), note = $('#fileNote'); note.hidden = false
  if (problems[0]?.why === 'columns') { note.textContent = say('noCols'); return }
  const names = new Map<string, number>()
  const own = rows.flatMap(r => {
    const area = unionAt(r.lon, r.lat); if (!area) return []
    const n = (names.get(r.name) ?? 0) + 1; names.set(r.name, n)
    const { x, y } = toXY(r.lon, r.lat)
    return [{ id: n > 1 ? `${r.name} (${n})` : r.name, x: Math.round(x), y: Math.round(y), area }]
  })
  if (!own.length) { note.textContent = say('noneIn', { p: place.name }); return }
  useCentres(own)
  note.textContent = say('loaded', { p: place.name, n: own.length, o: rows.length - own.length, b: problems.length, l: problems.length ? say('lines', { x: problems.slice(0, 8).map(p => p.line).join(', ') }) : '' })
}
function exportPlan() {
  if (!result) return
  const { plan, ranks } = result
  download(`within-reach-${place.key}.csv`, toCsv([['name', 'area', 'lat', 'lon', 'decision', 'places', 'places_beside_water', 'average_walk_m', 'opens_in_versions_of_9', 'rank_alone'],
    ...centres().map((c, i) => {
      const s = plan.chosen.indexOf(i), r = plan.perCentre[s], [lon, lat] = toLngLat(c.x, c.y), by = chosenBy(c.id)
      return [c.id, c.area, +lat.toFixed(6), +lon.toFixed(6), by === 'must' ? 'open (officer)' : by === 'never' ? 'left out (officer)' : s >= 0 ? 'open' : 'wait', r ? Math.round(r.places) : 0, r ? Math.round(r.near) : 0, r ? Math.round(r.meanWalk) : '', firm?.[i] ?? '', ranks[i]]
    })]))
}
