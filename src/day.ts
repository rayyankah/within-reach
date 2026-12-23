// Step 4: the office's view of one morning. Counts come from the caregivers' phones; until a centre is open, an example shows how it works.
import { ama } from './ama'
import { line as privateLine, post, type Line } from './desk'
import { clock, CUTOFF, OPENS, readCount, SPOT, today, type Count } from './kit'
import { isRunning, ring, run, scene, setScene, setTime, type Scene } from './life'
import { toLngLat } from './data'
import { closePopup, map, showAll, showView } from './map'
import { openMessage } from './message'
import { code, kitUrl, phone } from './open'
import { place } from './places'
import { play } from './sound'
import { rng } from './solver'
import { centres, deskKey, result, save, state } from './state'
import { $, esc, num, t, toast } from './ui'
import { isRisky, tomorrow } from './weather'
import { say } from './words'
import { openSlots } from './work'

const LONG = 90, CUT = CUTOFF / LONG // the replay runs from 9:00 to 10:30
interface Case { slot: number; until: number; how: 'home' | 'coming' | 'found' }
let s: Scene | null = null, cases: Case[] = [], time = 0, example = true, slots: number[] = [], on = false
let live: Count | null = null // the phone that is open in this browser

/** Turn the plan into a morning in which most children arrive by half past nine and a few do not. */
export function dayScene(open: number[]): { scene: Scene; cases: Case[] } {
  const base = scene(result!.plan), r = rng(11), out: Case[] = [], keep = new Set(open)
  const doors = base.doors.map(d => ({ ...d, arrive: [] as number[] })), at = new Map(doors.map((d, i) => [`${d.at}`, i]))
  const dots = base.dots.flatMap(d => {
    const slot = d.to ? at.get(`${d.to}`)! : -1; if (!keep.has(slot) || r() > 0.86) return [] // not every place is taken
    const leave = r() * 0.17, walk = 0.07 + r() * 0.08
    if (r() < (d.near ? 0.06 : 0.035)) {
      const p = r(), how: Case['how'] = p < 0.55 ? 'home' : p < 0.88 ? 'coming' : 'found', until = CUT + (how === 'found' ? 14 + r() * 16 : 2 + r() * 20) / LONG
      out.push({ slot, until, how }); if (how !== 'home') doors[slot].arrive.push(until + 0.08)
      return [{ ...d, to: how === 'home' ? null : d.to, leave: until, walk: 0.08, lostFrom: CUT, lostUntil: until }]
    }
    doors[slot].arrive.push(leave + walk); return [{ ...d, leave, walk }]
  })
  return { scene: { ...base, doors, dots }, cases: out.sort((a, b) => a.until - b.until) }
}

export function startDay() {
  closePopup(); on = true; const o = openSlots(); slots = o.slots; example = o.example
  $('#day').innerHTML = `<h2>${t('dayTitle')}</h2><p class="${example ? 'warn' : 'sub'}">${t(example ? 'dayExample' : 'dayReal', { n: slots.length })}</p>
    <div id="live"></div><div class="phonecall"><p>${t('phoneLead')}</p><button class="primary" id="hold">${t('phoneOpen')}</button>
      <div class="kitbox own">${code(sampleUrl(centres().findIndex(c => c.id === caller())))}<p><b>${t('ownPhone')}</b> ${t('ownPhoneLead')} <a id="ownopen" href="${sampleUrl(centres().findIndex(c => c.id === caller()))}" target="_blank" rel="noopener">${t('ownOpen')}</a></p></div></div>
    ${example ? `<div id="clocks"><p class="clock" id="dclock" aria-hidden="true">9:00</p><div class="play"><button class="round" id="dplay"></button><input type="range" id="dscrub" min="0" max="1000" value="0" aria-label="${t('mornScrub')}"></div>
    <div class="two"><p class="gold"><b id="din">0</b><span>${t('dayIn')}</span></p><p class="red"><b id="dout">0</b><span>${t('dayOut')}</span></p></div><ul class="list feed" id="feed" aria-live="polite"></ul></div>` : '<ul class="list feed" id="feed" aria-live="polite"></ul>'}
    <section id="rain" class="rain"></section>
    <details><summary>${t('dayLink')}</summary><p class="sub">${t('dayLinkNote')}</p><form id="linkform" class="row"><input id="linkbox" aria-label="${t('dayLink')}" autocomplete="off"><button class="soft">${t('dayAdd')}</button></form></details>
    <button class="primary onward" id="toresults">${t('on_day')}</button>`
  $('#hold').onclick = () => phone.show(caller())
  $('#toresults').onclick = () => dayTo.next()
  $('#linkform').onsubmit = e => { e.preventDefault(); const c = readCount($<HTMLInputElement>('#linkbox').value); if (c) { addCount(c); $<HTMLInputElement>('#linkbox').value = '' } else toast(say('dayBad')) }
  if (example) {
    const d = dayScene(slots); s = d.scene; cases = d.cases; time = 0
    $('#dplay').onclick = () => { run(!isRunning(), tick); face() }
    $<HTMLInputElement>('#dscrub').oninput = e => { run(false); time = +(e.target as HTMLInputElement).value / 1000; setTime(time); paint(); face() }
    showView({ chosen: result!.plan.chosen }); showAll(); setScene(s); setTime(0); run(true, tick); paint(); face()
    ama(say('dayAma'))
  } else { s = null; showView({ chosen: slots.map(x => result!.plan.chosen[x]) }); showAll(); feed(); ama(say('dayAma2')) }
  void drawRain(); drawLive(); void look()
}
/** The centre whose example phone a visitor can hold. */
const caller = () => centres()[result!.plan.chosen[slots[0]]].id
const sampleUrl = (i: number) => kitUrl(i).replace('/centre/#', '/centre/?sample#')
export const dayTo = { next: () => {} }
export function stopDay() { on = false; run(false); setScene(null) }

let told = 0
function tick(x: number) {
  const before = time; time = x; paint()
  if (before < CUT && x >= CUT) { play('drop'); ama(say('dayAmaCut', { n: cases.length }), 'worried') }
  if (x >= 1) { face(); ama(say('dayAmaEnd'), 'glad') }
  const solved = cases.filter(c => c.until <= x).length; if (solved > told && x > CUT) play('tap'); told = solved
}
const face = () => { const go = isRunning(); if ($('#dplay')) { $('#dplay').innerHTML = go ? '<svg viewBox="0 0 20 20"><path d="M5 3h4v14H5zM11 3h4v14h-4z"/></svg>' : '<svg viewBox="0 0 20 20"><path d="M5 2.500v15l12-7.500z"/></svg>'; $('#dplay').setAttribute('aria-label', say(go ? 'pause' : 'playIt')) } }
let shown = ''
function paint() {
  if (!s || !$('#dclock')) return
  $('#dclock').textContent = clock(OPENS + Math.floor(time * LONG)); $<HTMLInputElement>('#dscrub').value = String(Math.round(time * 1000))
  const inside = s.dots.filter(d => d.to && d.leave + d.walk <= time).length, lost = time >= CUT ? cases.filter(c => c.until > time) : []
  $('#din').textContent = num(inside); $('#dout').textContent = num(lost.length)
  const name = (c: Case) => esc(centres()[result!.plan.chosen[c.slot]].id), key = `${time >= CUT}/${lost.length}`
  if (key === shown && $('#feed').childElementCount) return; shown = key
  const rows = time < CUT ? [] : [...lost.map(c => `<li class="late"><b>${name(c)}</b><span>${t('feedLost')}</span></li>`), ...cases.filter(c => c.until <= time).reverse().map(c => `<li><b>${clock(OPENS + Math.round(c.until * LONG))} ${name(c)}</b><span>${t(`feed_${c.how}`)}</span></li>`)]
  $('#feed').innerHTML = rows.length ? rows.slice(0, 9).join('') : `<li><span>${t('feedWait')}</span></li>`
}
/** Real counts for today, newest first; centres with a missing child on top, then those that have not reported. */
function feed() {
  const list = result!.plan.chosen, d = today(), rows = slots.map(x => centres()[list[x]].id).map(id => ({ id, c: state.counts.filter(c => c.c === id && c.d === d).sort((a, b) => b.t - a.t)[0] }))
  rows.sort((a, b) => (b.c ? b.c.q + b.c.l + 1 : 0.5) - (a.c ? a.c.q + a.c.l + 1 : 0.5))
  $('#feed').innerHTML = rows.map(({ id, c }) => `<li class="${c && c.q + c.l ? 'late' : ''}"><b>${esc(id)}</b><span>${c ? line(c) : t('feedNone')}</span></li>`).join('')
}
const whereabouts = (c: Count) => (c.l ? t(c.l > 1 ? 'feedLook' : 'feedLook1', { n: c.l }) : c.q ? t(c.q > 1 ? 'feedAsk' : 'feedAsk1', { n: c.q }) : t('feedKnown'))
const line = (c: Count) => `${t('feedCount', { h: c.h, e: c.e, time: clock(c.t) })} ${whereabouts(c)}`
function drawLive() {
  const box = $('#live'); if (!box || !live) return
  const lost = live.q + live.l, past = live.t >= OPENS + CUTOFF
  box.innerHTML = `<p class="livebox ${lost && past ? 'late' : ''}"><small>${t(live.sample ? 'liveSample' : 'liveTag')} ${esc(live.c)}</small><b>${t('feedCount', { h: live.h, e: live.e, time: clock(live.t) })}</b><span>${past ? whereabouts(live) : t('feedArriving')}</span></p>`
}
export function addCount(c: Count) {
  if (!centres().some(q => q.id === c.c)) return toast(say('dayOther'))
  state.counts = [...state.counts.filter(q => !(q.c === c.c && q.d === c.d)), c].slice(-2000); save(); toast(say('dayGot', { c: c.c })); play('good')
  if (on && !example) feed()
}
/** The caregiver's page, open in the same browser, leaves its count here after every tap. */
export function listen() {
  addEventListener('storage', e => {
    if (e.key !== SPOT || !e.newValue) return
    show(JSON.parse(e.newValue) as Count)
  })
  setInterval(() => void look(), 3000)
  addEventListener('message', e => { if (e.origin === location.origin && e.data?.count) { live = e.data.count as Count; drawLive(); toast(say('dayGot', { c: live.c })) } })
}

/** Put the newest count on the screen: red while nobody knows where a child is, gold when everyone is found. */
function show(c: Count) {
  const was = live?.c === c.c ? live : null; live = c; if (!on) return
  drawLive(); const at = centres().find(q => q.id === c.c); if (!at) return
  if (c.t >= OPENS + CUTOFF && c.q + c.l > 0) ring(at.x, at.y, 'red'); else if (was && was.q + was.l > 0 && c.q + c.l === 0) { ring(at.x, at.y, 'gold'); play('good') }
}
// ---- counts that come in by themselves from phones that scanned a code ----
let office: Line | null = null, stamp = '', asking = false, turn = 0
const opened = new Map<string, string>()
/** Ask the letter box every three seconds while the morning is on screen, and now and then while a centre is open. */
async function look() {
  const real = centres().filter(c => state.work[c.id]?.open).map(c => c.id); turn++
  if (asking || document.hidden || !state.desk || !result || !(on || (real.length && turn % 6 === 0))) return
  asking = true
  try {
    office ??= await privateLine(deskKey()); const ids = [...new Set([...(on ? [caller()] : []), ...real])], slots = await Promise.all(ids.map(office.slot))
    const j = await post({ room: office.room, since: stamp, slots }); if (j.stamp) stamp = j.stamp
    for (const [i, s] of slots.entries()) {
      const box = j.boxes[s]; if (!box || opened.get(s) === box) continue; opened.set(s, box)
      const c = readCount(await office.unlock(ids[i], box) ?? ''); if (!c || c.c !== ids[i]) continue
      if (c.sample) { if (!on) continue; if (live?.c !== c.c) hear(c.c) } else { state.counts = [...state.counts.filter(q => !(q.c === c.c && q.d === c.d)), c].slice(-2000); save(); if (on && !example) feed() }
      show(c)
    }
  } catch { /* no connection: ask again in a moment */ }
  asking = false
}
/** The first message from a visitor's own phone. */
function hear(id: string) {
  const c = centres().find(q => q.id === id)!; run(false); face(); setScene(null); map.flyTo({ center: toLngLat(c.x, c.y), zoom: 14 }); play('good'); ama(say('ownAma', { c: id })); $('#panel').scrollTo({ top: 0, behavior: 'smooth' })
}

/** A phone beside the map, showing exactly what a caregiver sees. */
export function showPhone(id: string) {
  const i = centres().findIndex(c => c.id === id); if (i < 0) return
  const src = sampleUrl(i)
  if (innerWidth <= 820) { window.open(src, '_blank'); return }
  const c = centres()[i]; run(false); face(); setScene(null); document.body.classList.add('phoning'); live = null
  map.flyTo({ center: toLngLat(c.x, c.y), zoom: 14, offset: [150, 20] })
  $('#phone').innerHTML = `<div class="case"><iframe src="${esc(src)}" title="${t('phoneTitle')}" allow="vibrate"></iframe></div><button class="soft" id="hang">${t('phoneClose')}</button>`
  $('#phone').hidden = false; $('#hang').onclick = hidePhone; fitPhone()
  ama(say('phoneAma'))
}
/** The page inside is laid out for a phone 390 points wide, then made to fit the picture. */
function fitPhone() { const c = $('.case'); if (c) $<HTMLElement>('.case iframe').style.transform = `scale(${c.clientWidth / 390})` }
addEventListener('resize', () => { if (!$('#phone')?.hidden) fitPhone() })
export function hidePhone() { if ($('#phone').hidden) return; $('#phone').hidden = true; $('#phone').replaceChildren(); document.body.classList.remove('phoning'); if (on && s) { setScene(s); setTime(time) } if (on && live) ama(say('phoneAma2', { c: live.c })) }

async function drawRain() {
  const box = $('#rain'); box.innerHTML = `<h3>${t('rainTitle')}</h3><p class="sub">${t('rainBusy')}</p>`
  try {
    const w = await tomorrow(); if (!$('#rain')) return
    const draw = () => {
      const bad = isRisky(w, state.rainAt)
      $('#rain').innerHTML = `<h3>${t('rainTitle')}</h3><p class="${bad ? 'warn' : ''}"><b>${t('rainNow', { p: place.name, n: Math.round(w.rain), c: Math.round(w.chance) })}</b> ${t(w.storm ? 'rainStorm' : bad ? 'rainBad' : 'rainFine')}</p>
        <label class="inline">${t('rainLimit')} <input type="number" id="rainat" min="1" max="300" value="${state.rainAt}"> mm</label><button class="soft" id="rainsay">${t('rainSay')}</button><p class="sub">${t('rainWhy')}</p>`
      $<HTMLInputElement>('#rainat').onchange = e => { state.rainAt = Math.min(300, Math.max(1, +(e.target as HTMLInputElement).value || 35)); save(); draw() }
      $('#rainsay').onclick = () => openMessage(say('rainSay'), say('rainText', { p: place.name }))
    }
    draw()
  } catch { if ($('#rain')) $('#rain').innerHTML = `<h3>${t('rainTitle')}</h3><p class="sub">${t('rainNo')}</p>` }
}
