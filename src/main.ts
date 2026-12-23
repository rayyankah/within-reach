import '@fontsource/baloo-da-2/latin-600.css'
import '@fontsource/baloo-da-2/latin-700.css'
import '@fontsource/hind-siliguri/latin-400.css'
import '@fontsource/hind-siliguri/latin-600.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import './style.css'
import { amaPicture } from './ama'
import type { Stop } from './app'
import { globe } from './globe'
import { openPhoto } from './photo'
import { search, type Found } from './live'
import { choosePlace, livePlace, KISUMU, placeFrom, placeQuery, PLACES, progress, type Place } from './places'
import { $, count, esc, t } from './ui'
import { say, type Key } from './words'

if (new URLSearchParams(location.search).has('flat')) try { sessionStorage.setItem('within-reach/flat', '1') } catch { /* private mode */ } // ?flat shows the map that needs no 3D graphics
const ROOMS = ['find', 'try', 'plan', 'morning', 'open', 'day', 'results', 'ask'] as const
$('#app').innerHTML = `<main inert><div id="map" role="application"></div>
  <header id="bar"><a href="/" class="brand" title="${t('change')}">${t('name')}<small id="where"></small></a><nav id="stops" aria-label="Steps"></nav></header><button id="sound" class="quiet"></button><button id="askany" class="quiet" data-go="ask">${t('askAny')}</button>
  <div id="legend"></div><div id="phone" hidden></div>
  <aside id="panel"><div id="ama"></div>${ROOMS.map(s => `<section id="${s}" class="stop">${s === 'morning' ? '<div id="clockwork"></div><i id="go-morning"></i>' : ''}</section>`).join('')}</aside></main>
<div id="intro"></div><div id="sheet" hidden></div><div id="toast"><p role="status"></p><div class="row" hidden></div></div><section id="print"></section>`

/** One place per page load: choosing a place loads or builds its map, and the name at the top comes back here. */
async function enter(p: Place, first: Stop) {
  document.querySelectorAll<HTMLButtonElement>('#intro button, #intro input').forEach(b => { b.disabled = true })
  $('#wait').textContent = t(p.live && !p.kept ? 'bWait' : 'loading')
  choosePlace(p)
  if (p.live && !p.kept) {
    $('#found').innerHTML = ''; $('#intro .rest').hidden = true
    $('#built').innerHTML = (['homes', 'water', 'children', 'sites'] as const).map(s => `<li id="b-${s}" hidden></li>`).join('')
    const WORD: Record<string, Key> = { homes: 'bHomes', water: 'bWater', children: 'bChildren', sites: 'bSites' }
    progress.run = (s, n) => { const li = $(`#b-${s}`); if (li.hidden) { li.hidden = false; const [a, b] = say(WORD[s], { n: '|' }).split('|'); li.innerHTML = `${esc(a)}<b>0</b>${esc(b)}` } count(li.querySelector('b')!, n, 350) }
  }
  history.replaceState(null, '', `${placeQuery(p)}${location.hash}`)
  const slow = setTimeout(() => { if (p.live && !p.kept) $('#wait').innerHTML = `${t('bSlow')} <a href="/">${t('bStop')}</a>` }, 25_000)
  try {
    const app = await import('./app')
    await app.start(first); clearTimeout(slow)
    $('main').inert = false
    $('#intro').classList.add('gone')
    setTimeout(() => $('#intro').replaceChildren(), 700)
  } catch (e) { clearTimeout(slow); console.error(e); document.querySelectorAll<HTMLButtonElement>('#intro button, #intro input').forEach(b => { b.disabled = false }); $('#wait').innerHTML = `${t(/few-homes/.test(String(e)) ? 'bFew' : 'loadFail')} <a href="/">${t('again')}</a>` }
}

const READY = [KISUMU, ...PLACES] // these open without waiting
$('#intro').innerHTML = `<div class="open"><canvas id="globe" aria-hidden="true"></canvas><div>
  <p class="brand">${amaPicture}${t('name')}</p><h1>${t('introA')}</h1><p>${t('introB')}</p>
  <form id="search"><label for="q">${t('introQ')}</label><div><input id="q" autocomplete="off" maxlength="80" placeholder="${t('findPlace')}"><button class="primary">${t('findGo')}</button></div></form><div id="found" role="group"></div>
  <p id="wait" role="status"></p><ul id="built"></ul>
  <div class="rest"><p class="or">${t('pick')}</p><div class="places" role="group" aria-label="${t('pick')}">${READY.map(p => `<button data-p="${p.key}"><b>${esc(p.name)}</b><span>${esc(p.country)}</span></button>`).join('')}</div>
  <p><button class="link" id="photohome">${t('photoHome')}</button></p>
  <p class="src"><b class="made">SLAYHACKS 2026</b> ${t('sources')}: <a href="https://www.who.int/news-room/fact-sheets/detail/drowning" target="_blank" rel="noopener">WHO fact sheet on drowning, May 2026</a></p></div></div></div>`
const buttons = [...document.querySelectorAll<HTMLButtonElement>('#intro [data-p]')]
buttons.forEach((b, i) => { b.onclick = () => void enter(READY[i], 'find') })
$('#photohome').onclick = () => openPhoto()
$('#search').onsubmit = async e => {
  e.preventDefault(); const q = $<HTMLInputElement>('#q').value.trim(); if (!q) return
  $('#wait').textContent = t('findBusy'); $('#found').innerHTML = ''
  try {
    const list = await search(q); $('#wait').textContent = list.length ? '' : t('findNone')
    $('#found').innerHTML = list.map((f: Found, i) => `<button data-f="${i}"><b>${esc(f.name)}</b> <span>${esc([f.region, f.country].filter(Boolean).join(', '))}</span></button>`).join('')
    const chips = [...document.querySelectorAll<HTMLButtonElement>('#found button')]
    chips.forEach((b, i) => { b.onclick = () => void enter(livePlace(list[i].name, list[i].country, list[i].lat, list[i].lon), 'find') })
    turn?.(list, chips); chips[0]?.focus()
  } catch { $('#wait').textContent = t('findFail') }
}
const asked = placeFrom(location.search), room = ROOMS.find(s => s === new URLSearchParams(location.search).get('go'))
const turn = asked ? null : globe($<HTMLCanvasElement>('#globe'), READY, buttons)
if (asked) void enter(asked, room ?? 'find')

if (import.meta.env.DEV) Object.assign(window, { showPhoto: async (url: string, l: unknown) => (await import('./photo')).show(url, l as never) })
