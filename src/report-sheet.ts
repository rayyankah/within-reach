import type { Hazard } from '../server/extract'
import type { Spot } from '../server/look'
import { ama } from './ama'
import { hideCard, onClose, openCard } from './sheet'
import { ring } from './life'
import { play } from './sound'
import { record } from './audio'
import { toXY, unionAt } from './data'
import { askForPoint, givePoint, map, popup, REACH } from './map'
import { place } from './places'
import saved from './saved.json'
import { centres, replan, result, state, type SavedReport } from './state'
import { $, esc, num, say, t, toast } from './ui'
import type { Key } from './words'

const KINDS = ['pond', 'ditch', 'canal', 'river', 'lake', 'well', 'other'] as const
let recorder: Awaited<ReturnType<typeof record>> | null = null
let turn = 0 // a closed sheet ignores answers that arrive late

export function openSheet() { askNote() }
onClose.run = () => { turn++; recorder?.stop(); recorder = null }
const card = (html: string) => openCard(t('report'), html)
/** A spot found in a photo becomes a report that the person checks like any other. */
export function fromPhoto(s: Spot) {
  const kind = (['pond', 'ditch', 'canal', 'river', 'lake', 'well'] as string[]).includes(s.kind) ? (s.kind as Hazard['hazard']) : 'other'
  check({ is_report: true, hazard: kind, distance_m: null, distance_words: null, fenced: s.barrier === 'unclear' ? 'unknown' : s.barrier, children_nearby: null, place_words: null, heard: s.what, summary_en: say('fromPhoto'), ask_next: null }, 'ai')
}

function askNote(message = '', typed = '') {
  card(`<h2>${t('report')}</h2>${message ? `<p class="warn" role="alert">${esc(message)}</p>` : navigator.onLine ? '' : `<p class="warn">${t('offline')}</p>`}
    <button class="mic" id="mic">${t('speak')}</button>
    <label class="typed">${t('type')}<textarea id="txt" rows="3" maxlength="1500" placeholder="${t('placeholder')}">${esc(typed)}</textarea></label>
    <div class="row"><button class="primary" id="go">${t('read')}</button><button class="link" id="hand">${t('byHand')}</button></div>
    <div class="ex"><span>${t('tryOne')}</span>${saved.map((s, i) => `<button data-e="${i}" lang="${s.lang}"><b>${s.language}</b> ${esc(s.note)}</button>`).join('')}</div><p class="sub">${t('privacy')}</p>`)
  $('#mic').focus()
  $('#hand').onclick = () => check(null, 'hand')
  $('#go').onclick = () => { const s = $<HTMLTextAreaElement>('#txt').value.trim(); if (s) void send({ text: s }, s) }
  document.querySelectorAll<HTMLButtonElement>('#sheet [data-e]').forEach(b => { const s = saved[+b.dataset.e!]; b.onclick = () => void send({ text: s.note }, s.note, s.hazard as Hazard) })
  $('#mic').onclick = async () => {
    if (recorder) return recorder.stop()
    const mine = turn
    try { recorder = await record() } catch { return askNote(say('mic')) }
    if (mine !== turn) { recorder.stop(); recorder = null; return }
    $('#mic').textContent = say('stop'); $('#mic').classList.add('on')
    try { const audio = await recorder.done; recorder = null; if (mine === turn) await send({ audio }, '') }
    catch { recorder = null; if (mine === turn) askNote(say('noVoice')) }
  }
}

async function send(body: object, typed: string, fallback?: Hazard) {
  const mine = ++turn
  card(`<h2>${t('report')}</h2><p class="busy" role="status">${t('reading')}</p>`)
  try {
    const r = await fetch('/api/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(55_000) })
    const j = await r.json().catch(() => ({ error: `Error ${r.status}` }))
    if (!r.ok) throw new Error(j.error)
    if (mine !== turn) return
    const h: Hazard = j.hazard
    if (!h.is_report) askNote(say('notReport'), typed); else check(h, 'ai')
  } catch (e) {
    if (mine !== turn) return
    if (fallback) check(fallback, 'saved')
    else askNote(navigator.onLine ? (e as Error).message : say('offline'), typed)
  }
}

/** Show what was understood. Every field can be corrected before it counts. */
function check(h: Hazard | null, from: 'ai' | 'saved' | 'hand') {
  const pick = (id: string, now: string, options: [string, Key][]) => `<select id="${id}">${options.map(([v, k]) => `<option value="${v}" ${v === now ? 'selected' : ''}>${t(k)}</option>`).join('')}</select>`
  card(`<h2>${t(h ? 'check' : 'byHand')}</h2>${h ? `<p class="heard">“${esc(h.heard)}”</p><p class="english">${esc(h.summary_en)}</p>` : ''}${from === 'saved' ? `<p class="warn">${t('saved')}</p>` : ''}<p class="sub">${t(h ? 'fixIt' : 'byHandLead')}</p>
    <div class="form"><label for="f1">${t('kind')}</label>${pick('f1', h?.hazard ?? 'pond', KINDS.map(k => [k, k]))}
    <label for="f2">${t('dist')}</label><span><input id="f2" type="number" inputmode="decimal" min="0" max="2000" step="any" value="${h?.distance_m ?? ''}" placeholder="${t('dontKnow')}"> ${t('metres')}${h && h.distance_m === null && h.distance_words ? `<small>“${esc(h.distance_words)}”</small>` : ''}</span>
    <label for="f3">${t('fence')}</label>${pick('f3', h?.fenced ?? 'unknown', [['unknown', 'dontKnow'], ['no', 'no'], ['yes', 'yes']])}
    <label for="f4">${t('kids')}</label><input id="f4" type="number" inputmode="numeric" min="0" max="100" step="1" value="${h?.children_nearby ?? ''}" placeholder="${t('dontKnow')}"></div>
    ${h?.ask_next ? `<p class="next">${esc(h.ask_next)}</p>` : ''}<div class="row"><button class="primary" id="ok">${t('confirm')}</button><button class="link" id="again">${t('again')}</button></div>`)
  $('#ok').focus(); $('#again').onclick = () => askNote()
  $('#ok').onclick = () => {
    const read = (id: string, max: number) => { const v = $<HTMLInputElement>(id).value; return v === '' ? null : Math.min(max, Math.max(0, Number(v))) }
    const kids = read('#f4', 100), far = read('#f2', 2000), kind = $<HTMLSelectElement>('#f1').value
    const note = [say(kind as Key), far === null ? '' : `${num(far)} ${say('metres')}`].filter(Boolean).join(', ')
    void placeReport({ kind, note, fenced: $<HTMLSelectElement>('#f3').value as SavedReport['fenced'], children: kids === null ? null : Math.round(kids) })
  }
}

async function placeReport(r: Omit<SavedReport, 'x' | 'y' | 'id'>) {
  hideCard()
  if (map.getZoom() < 13.5) map.easeTo({ zoom: 13.5 })
  toast(say('tap'), true)
  $('#here').onclick = () => navigator.geolocation?.getCurrentPosition(
    p => { const { longitude: lon, latitude: lat } = p.coords; if (unionAt(lon, lat)) givePoint([lon, lat]); else toast(say('noHere', { p: place.name }), true) },
    () => toast(say('noHere', { p: place.name }), true), { timeout: 10_000 })
  let at = await askForPoint()
  while (at && !unionAt(...at)) { toast(say('outside', { p: place.name }), true); at = await askForPoint() }
  if (!at) return toast('')
  const p = toXY(...at)
  await addReports([{ ...r, ...p, id: Date.now() }], p)
}

const names = (ids: string[]) => ids.join(', ')
/** Add reports, plan again, and say in words what changed. */
export async function addReports(list: SavedReport[], at: { x: number; y: number }): Promise<string> {
  const before = result!, list0 = centres(), was = before.plan.chosen.map(i => list0[i].id)
  const nearest = list0.map((c, i) => ({ i, d: Math.hypot(c.x - at.x, c.y - at.y) })).filter(c => c.d <= REACH).sort((a, b) => a.d - b.d)[0]
  state.reports = [...state.reports, ...list]
  const after = await replan(), now = after.plan.chosen.map(i => list0[i].id)
  const opened = now.filter(c => !was.includes(c)), waits = was.filter(c => !now.includes(c))
  if (list.every(r => r.fenced === 'yes')) { toast(''); ama(say('fencedAdded')); return say('fencedAdded') }
  const effect = opened.length ? say('changed', { a: names(opened), b: names(waits) }) : nearest ? say('same', { c: list0[nearest.i].id, x: before.ranks[nearest.i], y: after.ranks[nearest.i] }) : say('noCentre')
  const more = Math.round(after.nearChildren - before.nearChildren), words = `${say(more > 1 ? 'added' : more === 1 ? 'added1' : 'added0', { n: more })} ${effect}`
  list.forEach((r, n) => ring(r.x, r.y, 'blue', n * 90))
  for (const c of opened) { const o = list0.find(q => q.id === c)!; ring(o.x, o.y, 'gold', 900) }
  play(opened.length ? 'good' : 'tap'); toast(''); ama(words, opened.length ? 'glad' : 'calm')
  return words
}
export function showReport(id: number) {
  const r = state.reports.find(q => q.id === id); if (!r) return
  const fence = r.fenced === 'unknown' ? t('dontKnow') : t(r.fenced)
  popup(r.x, r.y, `<b>${t('legReport')}</b>${r.example ? `<p>${t('exampleTag')}</p>` : `<p>${esc(r.note)}</p>`}<p>${t('fence')}: ${fence}. ${t('kids')}: ${r.children === null ? t('dontKnow') : num(r.children)}.</p><div class="row"><button id="rm">${t('remove')}</button></div>`,
    el => { el.querySelector<HTMLButtonElement>('#rm')!.onclick = () => { state.reports = state.reports.filter(q => q.id !== id); el.remove(); void replan() } })
}
