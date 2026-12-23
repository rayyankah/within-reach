// The page a caregiver keeps on her or his phone. Everything is stored on that phone and it works without a connection.
import '@fontsource/baloo-da-2/latin-600.css'
import '@fontsource/baloo-da-2/latin-700.css'
import '@fontsource/hind-siliguri/latin-400.css'
import '@fontsource/hind-siliguri/latin-600.css'
import './centre.css'
import { canClose, clock, count, countLink, CUTOFF, freshDay, OPENS, readKit, SPOT, today, unknown, type Child, type Count, type Day, type Kit, type Mark } from '../kit'
import { line, post, type Line } from '../desk'
import { play } from '../sound'
import { ARRIVE, CLASS, REPLY } from './sample'
import { EN, fill, LANGUAGES, RTL, type Word, type Words } from './words'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const sample = new URLSearchParams(location.search).has('sample')
const kit: Kit = readKit(location.hash) ?? { id: 'Sample centre', place: '', where: '', lat: 0, lon: 0, lang: 'en' }
const KEY = `within-reach/centre/${sample ? 'sample/' : ''}${kit.id}`

interface Saved { children: Child[]; day: Day; lang: string }
const blank = (): Saved => ({ children: sample ? CLASS : [], day: freshDay(today()), lang: kit.lang })
function restore(): Saved {
  if (sample) return blank()
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s && Array.isArray(s.children)) return { ...blank(), ...s, day: s.day?.date === today() ? s.day : freshDay(today()) } } catch { /* nothing saved */ }
  return blank()
}
const framed = parent !== window // shown beside the office's map, in the same browser
if (framed) document.documentElement.classList.add('framed')
let s = restore(), words: Words = EN, view: 'morning' | 'home' | 'children' = 'morning', early = false, edit: Child | null = null
const started = performance.now(), SPEED = 2.2 // sample minutes per second
let held = 0 // sample time stops at half past nine and runs again once every child has been asked about
const now = () => { if (!sample) { const d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 } const m = ((performance.now() - started) / 1000) * SPEED; return OPENS + Math.min(m, CUTOFF + held) }
const w = (k: Word, v?: Record<string, string | number>) => esc(fill(words[k] ?? EN[k], v))
const save = () => {
  if (!sample) try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage is full or blocked; the page still works */ }
  try { localStorage.setItem(SPOT, JSON.stringify({ ...count(kit.id, s.children, s.day, now()), sample })) } catch { /* no office page in this browser */ }
}
const status = (c: Child) => s.day.marks[c.id]?.s
function mark(id: number, to: Mark | null) {
  if (to) s.day.marks[id] = { ...s.day.marks[id], s: to, at: now() }; else { delete s.day.marks[id]; delete s.day.left[id] }
  play(to === 'here' ? 'door' : to === 'looking' ? 'drop' : 'tap'); save(); draw()
  if (sample && to === 'coming') setTimeout(() => { if (s.day.marks[id]?.s === 'coming') mark(id, 'here') }, 5000)
}
const checking = () => early || now() >= OPENS + CUTOFF

// ---- the three screens ----
const TONES = ['#ffb86b', '#7fd1c7', '#ffd45e', '#f79a86', '#9bc6f0', '#c7b5ee']
const face = (c: Child) => `<i style="--c:${TONES[c.id % TONES.length]}">${esc([...c.name][0] ?? '?')}</i>`
const age = (c: Child) => (c.age === 1 ? w('age1') : w('ageN', { n: c.age }))
function morning() {
  const lost = checking() ? unknown(s.children, s.day) : [], here = s.children.filter(c => status(c) === 'here').length, home = view === 'home'
  const ducks = `<div class="ducks" aria-hidden="true">${s.children.map(c => `<b class="${status(c) === 'here' ? 'in' : status(c) === 'home' ? 'safe' : lost.includes(c) ? 'gone' : ''}"></b>`).join('')}</div>`
  if (!s.children.length) return `<p class="empty">${w('none')}</p><button class="big" data-v="children">${w('add')}</button>`
  const people = home ? s.children.filter(c => status(c) === 'here') : [...s.children].sort((a, b) => a.name.localeCompare(b.name))
  return `<p class="total"><b>${w('here', { n: here, t: s.children.length })}</b></p>${ducks}
    ${lost.length ? `<section class="lost" role="alert"><h2>${lost.length === 1 ? w('missing1') : w('missing', { n: lost.length })}</h2><p>${w('missingLead')}</p>${lost.map(ask).join('')}</section>` : checking() && !home ? `<p class="good">${w('allGood')}</p>` : ''}
    <h2>${home ? w('goingHome') : w('tap')}</h2><p class="note">${home ? w('goingLead') : w('undo')}</p>
    <div class="grid">${people.map(c => { const on = home ? s.day.left[c.id] !== undefined : status(c) === 'here'; return `<button data-c="${c.id}" aria-pressed="${on}">${face(c)}<b>${esc(c.name)}</b><small>${home && on ? w('wentHome', { time: clock(s.day.left[c.id]) }) : status(c) === 'here' ? clock(s.day.marks[c.id].at) : status(c) === 'home' ? w('isHome') : age(c)}</small></button>` }).join('')}</div>
    ${home ? (s.day.closed !== null ? `<p class="good">${w('closed')}</p>` : `<button class="big" id="close" ${canClose(s.children, s.day) ? '' : 'disabled'}>${w('close')}</button><p class="note">${w('closeNot')}</p>`) : checking() ? '' : `<p class="note">${w('checkAt', { time: clock(OPENS + CUTOFF) })} <button class="link" id="early">${w('checkNow')}</button></p>`}
    ${kit.key && !framed ? `<p class="wire" id="wire" role="status">${wire()}</p>` : ''}<button class="send" id="send">${w('send')}</button><p class="note">${w('sendNote')}</p>`
}
function ask(c: Child) {
  const m = s.day.marks[c.id], tel = c.phone.replace(/[^\d+]/g, '')
  const head = `<div class="who">${face(c)}<p><b>${esc(c.name)}</b><span>${age(c)}</span>${c.water ? `<em>${w('water')}</em>` : ''}</p></div>`
  if (m?.s === 'looking') return `<div class="kid look" data-k="${c.id}">${head}<h3>${w('lookTitle', { name: c.name })}</h3><p>${w('lookLead')}</p><p class="timer" data-from="${m.asked ?? m.at}">${w('lookFor', { m: Math.floor(now() - (m.asked ?? m.at)) })}</p><button class="big safe" data-m="here">${w('found', { name: c.name })}</button></div>`
  const text = encodeURIComponent(fill(words.sms ?? EN.sms, { child: c.name, centre: kit.id }))
  const reach = tel || sample ? `<div class="two">${sample ? `<button data-try="call">${w('call')}</button><button data-try="message">${w('message')}</button>` : `<a href="tel:${tel}">${w('call')}</a><a href="sms:${tel}?&body=${text}">${w('message')}</a>`}</div>` : `<p class="note">${w('noPhone')}</p>`
  return `<div class="kid" data-k="${c.id}">${head}<p class="fam">${w('adult', { name: c.adult || '?' })}${m?.s === 'coming' ? ` · ${w('isComing')}` : ''}</p>${reach}<div class="ans" id="r${c.id}"></div>
    <div class="three"><button data-m="home">${w('isHome')}</button>${m?.s === 'coming' ? `<button data-m="here">${w('found', { name: c.name })}</button>` : `<button data-m="coming">${w('isComing')}</button>`}<button class="alarm" data-m="looking">${w('noAnswer')}</button></div></div>`
}
function people() {
  const c = edit
  if (c) return `<h2>${c.id ? esc(c.name) : w('add')}</h2><form id="form"><label>${w('name')}<input name="name" required maxlength="40" value="${esc(c.name)}"></label>
    <label>${w('age')}<select name="age">${[1, 2, 3, 4, 5].map(a => `<option ${a === c.age ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" name="water" ${c.water ? 'checked' : ''}> ${w('beside')}</label><label>${w('family')}<input name="adult" maxlength="40" value="${esc(c.adult)}"></label>
    <label>${w('phone')}<input name="phone" type="tel" inputmode="tel" maxlength="20" value="${esc(c.phone)}"></label><button class="big">${w('save')}</button><p><button type="button" class="link" id="cancel">${w('cancel')}</button>${c.id ? `<button type="button" class="link" id="remove">${w('remove')}</button>` : ''}</p></form>`
  return `<h2>${w('children')} (${s.children.length})</h2><button class="big" id="add">${w('add')}</button><ul class="list">${s.children.map(k => `<li><button data-e="${k.id}">${face(k)}<p><b>${esc(k.name)}</b><span>${age(k)}${k.water ? ` · ${w('water')}` : ''}</span></p></button></li>`).join('')}</ul>`
}

function draw() {
  const y = scrollY
  document.documentElement.lang = s.lang; document.documentElement.dir = RTL.includes(s.lang) ? 'rtl' : 'ltr'
  $('#app').innerHTML = `<header><div><b>${esc(kit.id)}</b><span>${esc(kit.where)}</span></div><time id="now">${clock(now())}</time><select id="lang" aria-label="Language">${LANGUAGES.map(([k, n]) => `<option value="${k}" ${k === s.lang ? 'selected' : ''}>${n}</option>`).join('')}</select></header>
    <main class="${view}">${view === 'children' ? people() : morning()}</main>
    <nav>${([['morning', 'morning'], ['home', 'goingHome'], ['children', 'children']] as const).map(([v, k]) => `<button data-v="${v}" aria-current="${v === view}">${w(k)}</button>`).join('')}</nav>`
  scrollTo(0, y)
}
let asked = false
setInterval(() => {
  const el = $('#now'); if (el) el.textContent = clock(now())
  document.querySelectorAll<HTMLElement>('.timer').forEach(t => { t.textContent = fill(words.lookFor ?? EN.lookFor, { m: Math.floor(now() - +t.dataset.from!) }) })
  if (sample) {
    let new_ = false; for (const [id, at] of Object.entries(ARRIVE)) if (!s.day.marks[+id] && now() >= OPENS + at) { s.day.marks[+id] = { s: 'here', at: OPENS + at }; new_ = true }
    if (new_ && view === 'morning') { play('tap'); save(); draw() }
    if (checking() && unknown(s.children, s.day).some(c => status(c) === 'looking')) { held += 0.25 * SPEED; if (Math.floor(held) !== Math.floor(held - 0.25 * SPEED)) save() } // the clock runs while someone is looking
  }
  if (!asked && checking() && view === 'morning') { asked = true; save(); draw(); scrollTo({ top: 0, behavior: 'smooth' }); if (unknown(s.children, s.day).length) { play('drop'); navigator.vibrate?.(200) } }
}, 250)

document.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return
  const id = +(b.closest<HTMLElement>('[data-k]')?.dataset.k ?? 0)
  if (b.dataset.v) { view = b.dataset.v as typeof view; edit = null; draw(); return scrollTo(0, 0) }
  if (b.dataset.m) { const to = b.dataset.m as Mark; if (to === 'looking') s.day.marks[id] = { s: 'looking', at: now(), asked: now() }; return mark(id, to) }
  if (b.dataset.c) {
    const c = +b.dataset.c
    if (view === 'home') { if (s.day.left[c] === undefined) s.day.left[c] = now(); else delete s.day.left[c]; play('tap'); save(); return draw() }
    return mark(c, status({ id: c } as Child) === 'here' ? null : 'here')
  }
  if (b.dataset.try) return void pretend(id, b)
  if (b.dataset.e) { edit = { ...s.children.find(c => c.id === +b.dataset.e!)! }; return draw() }
  if (b.id === 'early') { early = true; asked = true; return draw() }
  if (b.id === 'close') { s.day.closed = now(); play('good'); save(); return draw() }
  if (b.id === 'add') { edit = { id: 0, name: '', age: 2, water: false, adult: '', phone: '' }; draw(); return $('[name=name]').focus() }
  if (b.id === 'cancel') { edit = null; return draw() }
  if (b.id === 'remove') { s.children = s.children.filter(c => c.id !== edit!.id); delete s.day.marks[edit!.id]; edit = null; save(); return draw() }
  if (b.id === 'send') return void send()
})
document.addEventListener('submit', e => {
  e.preventDefault(); const f = new FormData(e.target as HTMLFormElement), name = String(f.get('name')).trim(); if (!name || !edit) return
  const c: Child = { id: edit.id || Math.max(0, ...s.children.map(k => k.id)) + 1, name, age: Number(f.get('age')), water: f.has('water'), adult: String(f.get('adult')).trim(), phone: String(f.get('phone')).trim() }
  s.children = edit.id ? s.children.map(k => (k.id === c.id ? c : k)) : [...s.children, c]; edit = null; play('good'); save(); draw()
})
document.addEventListener('change', e => { const t = e.target as HTMLSelectElement; if (t.id === 'lang') { s.lang = t.value; save(); void speak() } })

/** In the sample nobody is really called. The answer is written in advance. */
async function pretend(id: number, b: HTMLElement) {
  const box = $(`#r${id}`), c = s.children.find(k => k.id === id)!, wait = (ms: number) => new Promise(r => setTimeout(r, ms))
  b.parentElement!.querySelectorAll('button').forEach(x => { x.disabled = true }); box.innerHTML = '<p class="dots">…</p>'; await wait(1300)
  const say = { none: `${c.adult} did not answer.`, home: `${c.adult}: “${c.name} has a cold. We are at home.”`, coming: `${c.adult}: “We are on the path. Five minutes.”` }[REPLY[id] ?? 'home']
  if ($(`#r${id}`)) $(`#r${id}`).innerHTML = `<p class="reply">${esc(say)}</p>`
}
async function send() {
  const c = count(kit.id, s.children, s.day, now()), url = `${location.origin}/${kit.place}${countLink(c)}`, text = fill(words.count ?? EN.count, { centre: kit.id, n: c.h, t: c.e }); save()
  if (sample && parent !== window) { parent.postMessage({ count: { ...c, sample: true } }, location.origin); return }
  try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); $('#send').textContent = fill(words.sent ?? EN.sent) } } catch { /* the person closed the share sheet */ }
}
async function speak() {
  if (s.lang === 'en') words = EN
  else try { words = { ...EN, ...(await (await fetch(`/lang/${s.lang}.json`)).json()).words } } catch { words = EN }
  draw()
}
/** Send each new count to the office by itself. Without a connection it waits and tries again, so nothing is lost. */
let office: Line | null = null, told = '', toldAt = 0, failed = false, busy = false, rest = 0
const wire = () => (failed ? w('unwired') : told ? w('wired', { time: clock(toldAt) }) : '…')
async function tell() {
  if (!kit.key || framed || busy || !s.children.length || performance.now() < rest) return
  const c: Count = { ...count(kit.id, s.children, s.day, now()), sample }, news = JSON.stringify({ ...c, t: checking() }) ; if (news === told) return // half past nine is news too
  busy = true
  try { office ??= await line(kit.key); await post({ room: office.room, slot: await office.slot(kit.id), box: await office.lock(kit.id, countLink(c)) }); told = news; toldAt = c.t; failed = false }
  catch { failed = true; rest = performance.now() + 8000 }
  busy = false; if ($('#wire')) $('#wire').innerHTML = wire()
}
setInterval(() => void tell(), 1200); addEventListener('online', () => { rest = 0 })
void speak(); save()
if (!sample && 'serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('/sw.js')
