import '@fontsource/baloo-da-2/latin-600.css'
import '@fontsource/baloo-da-2/latin-700.css'
import '@fontsource/hind-siliguri/latin-400.css'
import '@fontsource/hind-siliguri/latin-600.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import './style.css'
import { globe } from './globe'
import { choosePlace, PLACES } from './places'
import { $, esc, t } from './ui'

$('#app').innerHTML = `<main inert><div id="map" role="application"></div><div id="mapbtns"></div><div id="legend"></div><aside id="panel"></aside></main>
<div id="intro"></div><div id="tour" role="region" aria-live="polite" hidden></div><div id="sheet" hidden></div>
<div id="toast"><p role="status"></p><div class="row" hidden></div></div><section id="print"></section>`

/** One place per page load: choosing a place loads its data, and "Change place" comes back here. */
async function enter(key: string, withTour: boolean) {
  document.querySelectorAll<HTMLButtonElement>('#intro button').forEach(b => { b.disabled = true })
  $('#wait').textContent = 'Loading the map…'
  choosePlace(key)
  history.replaceState(null, '', `?place=${key}`)
  try {
    const app = await import('./app')
    await app.start()
    $('main').inert = false
    $('#intro').classList.add('gone')
    setTimeout(() => $('#intro').replaceChildren(), 600)
    if (withTour) app.tour()
  } catch (e) { console.error(e); $('#wait').innerHTML = `${t('loadFail')} <a href="">${t('again')}</a>` }
}

$('#intro').innerHTML = `<div class="open"><canvas id="globe" aria-hidden="true"></canvas><div>
  <p class="brand">${t('name')}</p><h1>${t('introA')}</h1><p>${t('introB')}</p><p class="q">${t('introQ')}</p>
  <div class="places" role="group" aria-label="${t('pick')}">${PLACES.map(p => `<button data-p="${p.key}"><b>${esc(p.country)}</b><span>${esc(p.name)}</span></button>`).join('')}</div>
  <p id="wait" role="status"></p>
  <p class="src">${t('sources')}: <a href="https://www.who.int/news-room/fact-sheets/detail/drowning" target="_blank" rel="noopener">WHO fact sheet on drowning, May 2026</a></p></div></div>`
const buttons = [...document.querySelectorAll<HTMLButtonElement>('#intro [data-p]')]
buttons.forEach(b => { b.onclick = () => void enter(b.dataset.p!, true) })
const asked = new URLSearchParams(location.search).get('place')
if (PLACES.some(p => p.key === asked)) void enter(asked!, false)
else globe($<HTMLCanvasElement>('#globe'), PLACES, buttons)
