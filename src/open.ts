// Step 3: get each chosen centre ready, then hand its page to the caregiver.
import qrcode from 'qrcode-generator'
import { ama } from './ama'
import { ADVICE } from './advice'
import { LANGUAGES } from './centre/words'
import { toLngLat } from './data'
import { kitLink } from './kit'
import { ring } from './life'
import { drawPlan, flyTo, REACH } from './map'
import { copy, openMessage } from './message'
import { decide } from './panel'
import { openPhoto, photoTo } from './photo'
import { place, placeQuery } from './places'
import { openCard } from './sheet'
import { play } from './sound'
import { centres, deskKey, result, state } from './state'
import { $, esc, num, t } from './ui'
import { say, type Key } from './words'
import { addTask, change, CHECKS, isReady, steps, workOf } from './work'

export const phone: { show: (id: string) => void } = { show: () => {} }
/** The link that turns any phone into this centre's register. */
export function kitUrl(i: number) {
  const c = centres()[i], [lon, lat] = toLngLat(c.x, c.y)
  return `${location.origin}/centre/${kitLink({ id: c.id, place: placeQuery(), where: `${place.name}, ${place.country}`, lat, lon, lang: workOf(c.id).lang, key: deskKey() })}`
}
const kindWord = (k?: string) => (k ? t(`kind_${k}` as Key) : '')

export function drawOpen() {
  if (!result || !$('#open')) return
  const list = centres(), rows = result.plan.chosen.map((i, s) => ({ i, c: list[i], r: result!.plan.perCentre[s], w: workOf(list[i].id) })).sort((a, b) => Number(b.w.open) - Number(a.w.open) || steps(b.w).done - steps(a.w).done || b.r.near - a.r.near)
  const open = rows.filter(r => r.w.open).length
  $('#open').innerHTML = `<h2>${t('openTitle')}</h2><p class="big"><b>${open}</b><span>${t('openCount', { n: rows.length })}</span></p><p>${t('openLead')}</p>
    <ol class="list work">${rows.map(({ i, c, r, w }) => { const p = steps(w); return `<li><button data-w="${i}"><b>${esc(c.id)}</b><span>${kindWord(c.kind)} ${t('openFor', { n: num(r.places), w: num(r.near) })}</span><i class="meter ${w.open ? 'full' : ''}" style="--w:${p.done / p.of}"></i><em class="${w.open ? 'firm' : 'close'}">${w.open ? t('isOpen') : t('openSteps', { a: p.done, b: p.of })}</em></button></li>` }).join('')}</ol>
    <button class="primary onward" id="today">${t('on_open')}</button>`
  $('#open').querySelectorAll<HTMLElement>('[data-w]').forEach(b => { b.onclick = () => { const i = +b.dataset.w!, c = centres()[i]; flyTo(c.x, c.y, 15); showWork(i) } })
  $('#today').onclick = () => openTo.next()
}
export const openTo = { next: () => {} }
export function startOpen() { drawOpen(); ama(say(Object.values(state.work).some(w => w.open) ? 'openAma2' : 'openAma')) }

/** Water that was reported close to this centre becomes something to deal with before it opens. */
function nearbyWater(i: number) {
  const c = centres()[i]
  for (const r of state.reports) { const d = Math.hypot(r.x - c.x, r.y - c.y); if (r.fenced !== 'yes' && d < 60 && d < REACH) addTask(c.id, say('taskReport', { k: say((r.kind ?? 'other') as Key).toLowerCase(), d: Math.max(5, Math.round(d / 5) * 5) })) }
}
export function showWork(i: number) {
  const c = centres()[i]; nearbyWater(i); const w = workOf(c.id)
  const box = (id: string, on: boolean, text: string, attr: string) => `<label class="tick"><input type="checkbox" ${attr}="${id}" ${on ? 'checked' : ''}><span>${text}</span></label>`
  openCard(esc(c.id), `<h2>${esc(c.id)}</h2><p class="sub">${kindWord(c.kind)} ${t(c.kind === 'yard' ? 'yardNote' : c.kind ? 'realNote' : 'simNote')}</p>
    ${CHECKS.map(([group, list]) => `<section class="group"><h3>${t(`g_${group}`)}</h3>${list.map(k => box(k, w.done.includes(k), t(`c_${k}`), 'data-check')).join('')}
      ${group === 'safe' ? `${w.tasks.map(x => box(String(x.id), x.done, esc(x.text), 'data-task')).join('')}<button class="soft" id="yard">${t('checkYard')}</button><p class="sub">${t('checkYardNote')}</p>` : ''}
      ${group === 'families' ? `<button class="soft" id="invite">${t('invite')}</button>` : ''}</section>`).join('')}
    <section class="group"><h3>${t('g_open')}</h3>${isReady(w) || w.open ? kitHtml(i) : `<p class="sub">${t('notReady', { n: steps(w).of - steps(w).done })}</p>`}</section>`)
  const on = (sel: string, f: (el: HTMLInputElement) => void) => document.querySelectorAll<HTMLInputElement>(`#sheet ${sel}`).forEach(e => { e.onchange = () => { f(e); play(e.checked ? 'door' : 'tap'); again() } })
  const again = () => { const y = $('.card').scrollTop; showWork(i); $('.card').scrollTop = y; drawOpen(); drawPlan() }
  on('[data-check]', e => change(c.id, q => { const k = e.dataset.check as typeof q.done[number]; q.done = e.checked ? [...q.done, k] : q.done.filter(x => x !== k) }))
  on('[data-task]', e => change(c.id, q => { q.tasks.forEach(x => { if (x.id === +e.dataset.task!) x.done = e.checked }) }))
  $('#yard').onclick = () => { photoTo.task = spots => { spots.filter(s => s.barrier !== 'yes').forEach(s => addTask(c.id, `${say(s.kind as Key)}: ${ADVICE[s.kind]}`)); photoTo.task = null; again() }; openPhoto() }
  $('#invite').onclick = () => openMessage(say('invite'), say('inviteText', { c: c.id }))
  if ($('#kitlang')) $<HTMLSelectElement>('#kitlang').onchange = e => { change(c.id, q => { q.lang = (e.target as HTMLSelectElement).value }); again() }
  if ($('#kitcopy')) $('#kitcopy').onclick = () => void copy(kitUrl(i))
  if ($('#kittry')) $('#kittry').onclick = () => phone.show(c.id)
  if ($('#nowopen')) $('#nowopen').onclick = () => { change(c.id, q => { q.open = !q.open }); const o = workOf(c.id).open; if (o) { ring(c.x, c.y, 'gold'); play('good'); void decide(c.id, 'must') } again() }
}
export function code(url: string) { const q = qrcode(0, 'L'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 3, margin: 3, scalable: true }) }
function kitHtml(i: number) {
  const w = workOf(centres()[i].id)
  return `<p>${t('kitLead')}</p><div class="kitbox">${code(kitUrl(i))}<div><label class="lang">${t('kitLang')}<select id="kitlang">${LANGUAGES.map(([k, n]) => `<option value="${k}" ${k === w.lang ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <button class="soft" id="kitcopy">${t('kitCopy')}</button><button class="soft" id="kittry">${t('kitTry')}</button></div></div><button class="primary" id="nowopen">${t(w.open ? 'closeAgain' : 'nowOpen')}</button>`
}
