import { parseCentres, toCsv } from './csv'
import { buildNotes, cells, homes, nearMetres, toLngLat, toXY, unionAt } from './data'
import { closePopup, drawFlood, flyTo, popup, showAll } from './map'
import { place } from './places'
import { areaLimit, type CentreResult } from './solver'
import { ama } from './ama'
import { centres, counted, even, firm, maxBudget, replan, result, rise, save, scale, setRise, side, state, unionLimit } from './state'
import { play } from './sound'
import { ring } from './life'
import { $, count, download, esc, money, num, say, t, toast } from './ui'
import type { Key } from './words'

const reason = (c: CentreResult) => t('why', { p: Math.round(c.places), n: Math.round(c.near), w: Math.round(c.meanWalk), r: Math.round(c.reachable) })
const FIRM = 7 // of 9 versions

export interface Actions { find: () => void; five: () => void; report: () => void; photo: () => void; examples: () => void; share: () => void }

/** Build the plan and report screens once; refresh() then fills in numbers without losing focus. */
export function buildPanel(act: Actions) {
  $('#plan').innerHTML = `
  <div class="ask"><label for="k"><span>${t('open')}</span> <output id="kout"></output> <span>${t('centres')}</span></label>
    <input id="k" type="range" min="1"><p class="sub" id="of"></p>
    <p class="cost"><b id="bill"></b> ${t('costA')} <label>$<input type="number" id="each" min="1" max="100000" aria-label="${t('costEach')}"></label> <span>${t('costB')}</span></p><p class="sub">${t('costWhy')} <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8555188/" target="_blank" rel="noopener">${t('costSrc')}</a></p></div>
  <div aria-live="polite"><p class="big"><b id="n1">0</b><span>${t('toWater')}</span></p>
    <div class="bars"><div class="thePlan"><span>${t('plan')}</span><i id="b1"></i><b id="n1b"></b></div><div class="evenly"><span>${t('even')}</span><i id="b2"></i><b id="n2"></b></div><div class="evenly"><span>${t('busiest')}</span><i id="b3"></i><b id="n3"></b></div></div>
    <p class="sub"><span id="total"></span> <span id="walk"></span></p></div>
  <section id="yours"></section><i id="go-plan"></i>
  <section id="high" class="high"><h3>${t('hwTitle')}</h3><p class="sub">${t('hwLead')}</p>
    <label for="rise" id="riseout"></label><input id="rise" type="range" min="0" max="100" step="10" value="0">
    <div class="row"><button class="soft" id="risego">${t('hwPlay')}</button><button class="link" id="riseback" hidden>${t('hwBack')}</button></div>
    <div id="riseSays" aria-live="polite"></div></section><button class="link" id="playfive">${t('playFive')}</button>
  <details open><summary>${t('first')}</summary><p class="sub">${t('firmNote')}</p><ol class="list" id="list"></ol><h3>${t('nextUp')}</h3><ol class="list" id="nextList"></ol></details>
  <details><summary>${t('takeAway')}</summary><div class="stack"><button id="share">${t('share')}</button><button id="printbtn">${t('print')}</button><button id="csv">${t('exportCsv')}</button></div></details>
  <details><summary>${t('own')}</summary><p>${t('ownLead')}</p><label class="file">${t('pickFile')}<input type="file" id="file" accept=".csv,text/csv"></label>
    <div class="row"><button class="link" id="template">${t('template')}</button><button class="link" id="demo">${t('backDemo')}</button></div><p id="fileNote" class="warn" role="status" hidden></p>
    <label class="check"><input type="checkbox" id="fair"> ${t('fair', { a: place.area })}<small id="fairNote"></small></label></details>
  <details class="unknown"><summary>${t('unknown')}</summary><ul><li id="u1"></li>${(['u2', 'u3', 'u4', 'u5'] as Key[]).map(k => `<li>${t(k)}</li>`).join('')}</ul><p class="who">${t('who')}</p><p class="sub">${t('kept')}</p></details>`
  const beside = cells.reduce((n, c) => n + c.near, 0), low = buildNotes?.low || buildNotes?.guessed
  $('#find').innerHTML = `<h2>${esc(place.name)}${place.country ? `, ${esc(place.country)}` : ''}</h2>
  <dl class="facts"><div><dt>${num(homes.length)}</dt><dd>${t('fHomes')}</dd></div><div><dt id="fkids"></dt><dd>${t('fKids')} <button class="link" id="fix">${t('fix')}</button></dd></div><div class="hot"><dt id="fnear"></dt><dd>${t('fNear', { m: nearMetres })}</dd></div></dl>
  ${buildNotes?.saved === 'down' ? `<p class="warn">${t('fSaved', { d: '23 December 2026' })}</p>` : ''}${low ? `<p class="warn" id="lowkids">${t('fLow')}</p>` : ''}<form id="fixform" class="row" hidden><label class="lang">${t('fixAsk')}<input id="fixn" type="number" min="10" max="900000" required></label><button class="primary">${t('fixGo')}</button><button type="button" class="link" id="fixno">${t('fixNo')}</button><p class="sub">${t('fixWhy')}</p></form>
  <p>${place.live ? t(buildNotes?.saved ? 'fKept' : 'fLive', { d: '23 December 2026', r: buildNotes?.real ?? 0, y: buildNotes?.yards ?? 0 }) : `${esc(place.story)} <a href="${place.url}" target="_blank" rel="noopener">${esc(place.source)}</a>`}</p><i id="go-find"></i>
  <h3>${t('report')}</h3><p>${t('reportLead')}</p>
  <div class="ways"><button id="w1"><svg viewBox="0 0 24 24"><rect x="8.500" y="2" width="7" height="12" rx="3.500"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg><b>${t('way1')}</b><span>${t('way1b')}</span></button><button id="w2"><svg viewBox="0 0 24 24"><path d="M9 4L7.500 7H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1h-3.500L15 4z"/><circle cx="12" cy="13" r="4"/></svg><b>${t('way2')}</b><span>${t('way2b')}</span></button></div>
  <div class="row"><button class="link" id="sample">${t('sample')}</button><button class="link" id="clear"></button></div><p class="sub" id="sampleNote">${t('sampleNote')}</p><ul id="marks" class="list"></ul>`

  const figures = () => { $('#fkids').textContent = num(counted * scale()); $('#fnear').textContent = num(beside * scale()); $('#fixno').hidden = !state.kids; if ($('#lowkids')) $('#lowkids').hidden = !!state.kids }
  const fixed = (n: number | null) => { state.kids = n; $('#fixform').hidden = true; figures(); act.find(); void replan() }
  figures(); $('#fix').onclick = () => { const f = $('#fixform'); f.hidden = !f.hidden; if (!f.hidden) $('#fixn').focus() }
  $('#fixform').onsubmit = e => { e.preventDefault(); fixed(Math.round(+$<HTMLInputElement>('#fixn').value)) }; $('#fixno').onclick = () => fixed(null)
  const slider = $<HTMLInputElement>('#k')
  let hush = 0
  slider.oninput = () => {
    state.k = +slider.value; $('#kout').textContent = num(state.k); clearTimeout(hush)
    void replan().then(() => { clearTimeout(hush); hush = window.setTimeout(() => { if (result && !rise && document.body.dataset.stop === 'plan') ama(say('planAma', { k: state.k, n: num(result.plan.near) })) }, 200) }) // the duck repeats the new numbers once the slider rests
  }
  $<HTMLInputElement>('#each').oninput = e => { state.cost = Math.min(100_000, Math.max(1, +(e.target as HTMLInputElement).value || 1)); save(); bill() }
  $('#playfive').onclick = act.five
  highWater()
  $<HTMLInputElement>('#fair').onchange = () => { state.fair = !state.fair; void replan() }
  $('#w1').onclick = act.report; $('#w2').onclick = act.photo; $('#sample').onclick = act.examples; $('#share').onclick = act.share
  $('#clear').onclick = () => { state.reports = []; closePopup(); toast(''); void replan() }
  $('#printbtn').onclick = () => print(); $('#csv').onclick = exportPlan
  $('#template').onclick = () => download('centres.csv', toCsv([['name', 'lat', 'lon'], ...centres().map(c => { const [lon, lat] = toLngLat(c.x, c.y); return [c.id, +lat.toFixed(6), +lon.toFixed(6)] })]))
  $('#demo').onclick = () => { useCentres(null); $('#fileNote').hidden = true }
  $<HTMLInputElement>('#file').onchange = e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) void f.text().then(loadOwn); (e.target as HTMLInputElement).value = '' }
  $('#panel').onclick = e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-centre],[data-undo],[data-mark]')
    if (el?.dataset.undo) void decide(el.dataset.undo, null)
    else if (el?.dataset.mark) { const m = state.reports.find(r => r.id === +el.dataset.mark!); if (m) flyTo(m.x, m.y, 15) }
    else if (el?.dataset.centre) { const i = +el.dataset.centre, c = centres()[i]; flyTo(c.x, c.y); showCentre(i) }
  }
  refresh()
}

function firmTag(i: number) {
  if (!firm) return ''
  if (firm[i] < 3) return `<em class="sub">${t('waits9', { n: 9 - firm[i] })}</em>`
  return `<em class="${firm[i] >= FIRM ? 'firm' : 'close'}">${t(firm[i] >= FIRM ? 'firm' : 'close9', { n: firm[i] })}</em>`
}
const chosenBy = (id: string) => (state.must.includes(id) ? 'must' : state.never.includes(id) ? 'never' : null)

/** Move the water's edge and let the plan answer. The first plan is remembered, so the two can be compared. */
let dry: { chosen: number[]; near: number; served: number } | null = null, rising = 0
function highWater() {
  const slider = $<HTMLInputElement>('#rise'), label = () => { $('#riseout').textContent = +slider.value ? say('hwEdge', { m: slider.value }) : say('hwNone') }; label()
  const to = async (m: number) => {
    slider.value = String(m); label(); if (!rise && result) dry = { chosen: [...result.plan.chosen], near: result.nearChildren, served: result.plan.near }
    const before = new Set(result?.plan.chosen), now = await setRise(m); if (!now) return false
    drawFlood(); now.plan.chosen.filter(i => !before.has(i)).forEach((i, n) => { const c = centres()[i]; ring(c.x, c.y, 'gold', n * 90) }); if (now.plan.chosen.some(i => !before.has(i))) play('door')
    return true
  }
  const tell = async () => {
    $('#riseback').hidden = !rise; if (!rise || !result || !dry) { $('#riseSays').innerHTML = ''; return }
    const old = new Set(dry.chosen), fresh = result.plan.chosen.filter(i => !old.has(i)), turn = rising, before = dry, [kept] = await side([{ chosen: dry.chosen }]); if (turn !== rising || !rise || !result) return
    const won = result.plan.near - kept.near >= 1, share = (n: number, of: number) => Math.round((100 * n) / Math.max(1, of)), here = result, areas = new Set(centres().map(c => c.area)).size
    $('#riseSays').innerHTML = `<p>${t('hwCount', { a: num(result.nearChildren), b: num(dry.near) })}</p><p>${t('hwShare', { k: state.k, a: share(dry.served, dry.near), b: share(result.plan.near, result.nearChildren) })}</p><p id="hwNeed"></p>${won ? `<p>${t('hwOld', { a: num(kept.near), b: num(result.plan.near) })}</p>` : ''}${fresh.length ? `<p>${t(fresh.length === 1 ? 'hwMoved1' : 'hwMoved', { n: fresh.length })} ${t('hwNew')}: ${fresh.slice(0, 5).map(i => `<button class="link" data-centre="${i}">${esc(centres()[i].id)}</button>`).join(', ')}${fresh.length > 5 ? '…' : ''}</p>` : ''}<p class="sub">${t('hwNote')}</p>`
    ama(say('hwDone', { m: rise, n: num(result.nearChildren) }), 'worried')
    const goal = (before.served / Math.max(1, before.near)) * here.nearChildren, high = maxBudget(), [need] = await side([{ goal, most: high, areaCap: state.fair ? areaLimit(high, areas) : 1e9 }]), n = Math.max(state.k, need.chosen.length)
    if (turn === rising && $('#hwNeed')) $('#hwNeed').innerHTML = `<b>${need.near >= goal - 0.5 ? t('hwNeed', { n, c: money(n * state.cost) }) : t('hwMost', { n: high })}</b>`
  }
  slider.oninput = () => { rising++; void to(+slider.value).then(ok => { if (ok) void tell() }) }
  $('#riseback').onclick = () => { rising++; void to(0).then(() => { void tell(); dry = null; if (result) ama(say('planAma', { k: state.k, n: num(result.plan.near) })) }) }
  $('#risego').onclick = async () => {
    const turn = ++rising, go = $<HTMLButtonElement>('#risego'); go.disabled = true; closePopup(); showAll(); ama(say('hwAma'), 'worried'); await to(0)
    for (let m = 10; m <= 60 && turn === rising; m += 10) { await to(m); await new Promise(r => setTimeout(r, 650)) }
    go.disabled = false; if (turn === rising) await tell()
  }
}
const bill = () => { $('#bill').textContent = money(state.k * state.cost) }
export function refresh() {
  if (!result || !$('#k')) return
  const { plan, ranks } = result, list = centres(), scale = Math.max(plan.places, 1)
  const slider = $<HTMLInputElement>('#k'); slider.max = String(maxBudget()); slider.value = String(state.k)
  $('#kout').textContent = num(state.k); $('#of').textContent = say('of', { n: list.length, p: place.name })
  if (dry && plan.chosen.length !== dry.chosen.length) $('#riseSays').innerHTML = `<p>${t('hwOn', { m: rise })}</p>` // the budget changed, so the old comparison no longer fits
  bill(); if (document.activeElement !== $('#each')) $<HTMLInputElement>('#each').value = String(state.cost)
  $('#b1').style.setProperty('--w', String(plan.near / scale)); $('#b2').style.setProperty('--w', String(even.near / scale)); $('#b3').style.setProperty('--w', String(even.busy / scale))
  count($('#n1'), plan.near); $('#n1b').textContent = num(plan.near); $('#n2').textContent = num(even.near); $('#n3').textContent = num(even.busy)
  $('#fnear').textContent = num(result.nearChildren) // goes up when somebody reports water
  $('#total').textContent = say('ofPlaces', { n: num(plan.places) })
  $('#walk').textContent = say('walkCost', { a: Math.round(plan.meanWalk), b: Math.round(even.walk) })
  $<HTMLInputElement>('#fair').checked = state.fair; $('#fairNote').textContent = state.fair ? say('fairNote', { a: place.area, n: unionLimit() }) : ''
  $('#marks').innerHTML = state.reports.filter(r => !r.example).slice(-6).reverse().map(r => `<li><button data-mark="${r.id}"><b>${esc(r.note || t('legReport'))}</b></button></li>`).join('')
  $('#sample').hidden = state.reports.some(r => r.example); $('#sampleNote').hidden = !$('#sample').hidden
  $('#clear').hidden = !state.reports.length; $('#clear').textContent = `${say('clear')} (${num(state.reports.length)})`
  $('#u1').textContent = say(state.own ? 'u1own' : place.live ? 'u1live' : 'u1'); $('#demo').hidden = !state.own

  const rows = plan.perCentre.map((c, s) => ({ c, i: plan.chosen[s] })).sort((a, b) => b.c.near - a.c.near || b.c.places - a.c.places)
  $('#list').innerHTML = rows.map(({ c, i }) => `<li><button data-centre="${i}"><b>${esc(c.id)}</b><span>${reason(c)}</span>${state.must.includes(c.id) ? `<em class="mine">${t('mustTag')}</em>` : firmTag(i)}</button></li>`).join('')
  const waiting = list.map((_, i) => i).filter(i => !plan.chosen.includes(i) && !state.never.includes(list[i].id)).sort((a, b) => (firm ? firm[b] - firm[a] : 0) || ranks[a] - ranks[b]).slice(0, 5)
  $('#nextList').innerHTML = waiting.map(i => `<li><button data-centre="${i}"><b>${esc(list[i].id)}</b>${firmTag(i)}</button></li>`).join('')
  const mine = [...state.must, ...state.never].filter(id => list.some(c => c.id === id))
  $('#yours').hidden = !mine.length
  $('#yours').innerHTML = `<h2>${t('yourSay')}</h2><ul class="mine-list">${mine.map(id => `<li><b>${esc(id)}</b> <span>${t(chosenBy(id) === 'must' ? 'mustTag' : 'neverTag')}</span><button class="link" data-undo="${esc(id)}">${t('undo')}</button></li>`).join('')}</ul>`
  $('#print').innerHTML = `<h1>${t('first')}: ${num(plan.chosen.length)}</h1><p>${t(state.own ? 'u1own' : place.live ? 'u1live' : 'u1')}</p><ol>${rows.map(({ c, i }) => `<li><b>${esc(c.id)}</b> ${reason(c)} ${firmTag(i)}</li>`).join('')}</ol><p>${t('u2')}</p><p>${t('who')}</p>`
}

export function decide(id: string, to: 'must' | 'never' | null) {
  state.must = state.must.filter(x => x !== id); state.never = state.never.filter(x => x !== id)
  if (to) state[to].push(id)
  closePopup(); return replan()
}
export function showCentre(i: number) {
  if (!result) return
  const c = centres()[i], s = result.plan.chosen.indexOf(i), by = chosenBy(c.id)
  const words = s >= 0 ? reason(result.plan.perCentre[s]) : by === 'never' ? t('neverTag') : t('legClosed')
  popup(c.x, c.y, `<b>${esc(c.id)}</b><p>${words}</p>${by === 'must' ? `<p>${t('mustTag')}</p>` : ''}<div class="row">${by ? `<button data-d="">${t('auto')}</button>` : `<button data-d="must">${t('must')}</button><button data-d="never">${t('never')}</button>`}</div>`,
    el => el.querySelectorAll<HTMLButtonElement>('[data-d]').forEach(b => { b.onclick = () => void decide(c.id, (b.dataset.d || null) as 'must' | 'never' | null) }))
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
  download(`within-reach-${place.name}.csv`, toCsv([['name', 'area', 'lat', 'lon', 'decision', 'places', 'places_beside_water', 'average_walk_m', 'opens_in_versions_of_9', 'rank_alone'],
    ...centres().map((c, i) => {
      const s = plan.chosen.indexOf(i), r = plan.perCentre[s], [lon, lat] = toLngLat(c.x, c.y), by = chosenBy(c.id)
      return [c.id, c.area, +lat.toFixed(6), +lon.toFixed(6), by === 'must' ? 'open (officer)' : by === 'never' ? 'left out (officer)' : s >= 0 ? 'open' : 'wait', r ? Math.round(r.places) : 0, r ? Math.round(r.near) : 0, r ? Math.round(r.meanWalk) : '', firm?.[i] ?? '', ranks[i]]
    })]))
}
