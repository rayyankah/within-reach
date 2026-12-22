import '@fontsource/baloo-da-2/600.css'
import '@fontsource/baloo-da-2/700.css'
import '@fontsource/hind-siliguri/400.css'
import '@fontsource/hind-siliguri/600.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import './style.css'
import { tr, type Key, type Lang } from './i18n'

// The opening screen shows at once. The map and its data load behind it.
const query = new URLSearchParams(location.search), $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
function savedLanguage(): Lang {
  const asked = query.get('lang')
  if (asked) return asked === 'bn' ? 'bn' : 'en'
  try { return JSON.parse(localStorage.getItem('nine-to-one/1') ?? 'null')?.lang === 'bn' ? 'bn' : 'en' } catch { return 'en' }
}
let lang = savedLanguage()
const t = (k: Key) => tr(k, lang)

$('#app').innerHTML = `<main inert><div id="map" role="application"></div><div id="mapbtns"></div><div id="legend"></div><aside id="panel"></aside></main>
<div id="intro"></div><div id="tour" role="region" aria-live="polite" hidden></div><div id="sheet" hidden></div>
<div id="toast"><p role="status"></p><div class="row" hidden></div></div><section id="print"></section>`

const load = () => import('./app').then(async app => { await app.start(lang); return app })
let app = load()
app.catch(() => {}) // shown when the reader presses a button

async function enter(withTour: boolean) {
  document.querySelectorAll<HTMLButtonElement>('#intro button').forEach(b => { b.disabled = true })
  $('#wait').textContent = t('loading')
  try {
    const a = await app
    a.useLanguage(lang)
    $('main').inert = false
    $('#intro').classList.add('gone')
    setTimeout(() => $('#intro').replaceChildren(), 600)
    if (withTour) a.tour()
  } catch { intro(); $('#wait').textContent = t('loadFail'); $('#start').onclick = () => location.reload(); $('#look').onclick = () => location.reload() }
}

function intro() {
  document.documentElement.lang = lang
  const ticks = Array.from({ length: 12 }, (_, i) => `<line x1="60" y1="13" x2="60" y2="19" transform="rotate(${i * 30} 60 60)"/>`).join('')
  $('#intro').innerHTML = `<div><svg class="clock" viewBox="0 0 120 120" aria-hidden="true"><path d="M60 60 L10 60 A50 50 0 0 1 85 16.7 Z"/><circle cx="60" cy="60" r="50"/>${ticks}<line class="hand" x1="60" y1="60" x2="60" y2="24"/></svg>
  <h1>${t('introA')}</h1><p>${t('introB')}</p><p>${t('introC')}</p><p class="q">${t('introQ')}</p>
  <div class="row"><button class="primary" id="look">${t('tour')}</button><button class="link" id="start">${t('start')}</button><button class="link" id="lang2">${lang === 'en' ? 'বাংলা' : 'English'}</button></div><p id="wait" role="status"></p>
  <p class="src">${t('sources')}: <a href="https://injepijournal.biomedcentral.com/articles/10.1186/s40621-021-00351-9" target="_blank" rel="noopener">Injury Epidemiology 2021</a>, <a href="https://www.thedailystar.net/news/bangladesh/news/childrens-drowning-risk-grows-care-centres-remain-shut-4224186" target="_blank" rel="noopener">The Daily Star, 15 July 2026</a></p></div>`
  $('#start').onclick = () => void enter(false)
  $('#look').onclick = () => void enter(true)
  $('#lang2').onclick = () => { lang = lang === 'en' ? 'bn' : 'en'; intro() }
}
intro()
if (query.has('map')) void enter(false)
