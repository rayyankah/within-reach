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
import { choosePlace, PLACES } from './places'
import { $, esc, t } from './ui'

$('#app').innerHTML = `<main inert><div id="map" role="application"></div>
  <header id="bar"><a href="/" class="brand" title="${t('change')}">${t('name')}<small id="where"></small></a><nav id="stops" aria-label="Steps"></nav></header><button id="sound" class="quiet"></button>
  <div id="legend"></div>
  <aside id="panel"><div id="ama"></div>${['try', 'plan', 'morning', 'report', 'ask'].map(s => `<section id="${s}" class="stop">${s === 'morning' ? '<div id="clockwork"></div><i id="go-morning"></i>' : ''}</section>`).join('')}</aside></main>
<div id="intro"></div><div id="sheet" hidden></div><div id="toast"><p role="status"></p><div class="row" hidden></div></div><section id="print"></section>`

/** One place per page load: choosing a place loads its data, and the name at the top comes back here. */
async function enter(key: string, first: Stop) {
  document.querySelectorAll<HTMLButtonElement>('#intro button').forEach(b => { b.disabled = true })
  $('#wait').textContent = t('loading')
  choosePlace(key)
  history.replaceState(null, '', `?place=${key}${location.hash}`)
  try {
    const app = await import('./app')
    await app.start(first)
    $('main').inert = false
    $('#intro').classList.add('gone')
    setTimeout(() => $('#intro').replaceChildren(), 700)
  } catch (e) { console.error(e); globe($<HTMLCanvasElement>('#globe'), PLACES, buttons); $('#wait').innerHTML = `${t(/webgl/i.test(String(e)) ? 'noWebgl' : 'loadFail')} <a href="">${t('again')}</a>` }
}

$('#intro').innerHTML = `<div class="open"><canvas id="globe" aria-hidden="true"></canvas><div>
  <p class="brand">${amaPicture}${t('name')}</p><h1>${t('introA')}</h1><p>${t('introB')}</p><p class="q">${t('introQ')}</p>
  <div class="places" role="group" aria-label="${t('pick')}">${PLACES.map(p => `<button data-p="${p.key}"><b>${esc(p.country)}</b><span>${esc(p.tease)}</span></button>`).join('')}</div>
  <p id="wait" role="status"></p><p><button class="link" id="photohome">${t('photoHome')}</button></p>
  <p class="src">${t('sources')}: <a href="https://www.who.int/news-room/fact-sheets/detail/drowning" target="_blank" rel="noopener">WHO fact sheet on drowning, May 2026</a></p></div></div>`
const buttons = [...document.querySelectorAll<HTMLButtonElement>('#intro [data-p]')]
buttons.forEach(b => { b.onclick = () => void enter(b.dataset.p!, 'try') })
$('#photohome').onclick = () => openPhoto()
const q = new URLSearchParams(location.search), asked = q.get('place'), stop = ['try', 'plan', 'morning', 'report', 'ask'].find(s => s === q.get('go')) as Stop | undefined
if (PLACES.some(p => p.key === asked)) void enter(asked!, stop ?? 'plan')
else globe($<HTMLCanvasElement>('#globe'), PLACES, buttons)

if (import.meta.env.DEV) Object.assign(window, { showPhoto: async (url: string, l: unknown) => (await import('./photo')).show(url, l as never) })
