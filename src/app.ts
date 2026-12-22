import { homes } from './data'
import type { Lang } from './i18n'
import { closePopup, drawLabels, drawPlan, flyTo, givePoint, isPlacing, REACH, showAll, startMap } from './map'
import { buildPanel, refresh, showCentre } from './panel'
import { addReports, closeSheet, openSheet, showReport } from './report-sheet'
import { centres, onResult, replan, result, save, state, type SavedReport } from './state'
import { startTour } from './tour'
import { $, t, toast } from './ui'

let endTour = () => {}

/** Twelve made-up reports around one closed centre, to show how reports move the plan. */
async function examples(): Promise<string> {
  if (!result || state.reports.some(r => r.example)) return ''
  const open = new Set(result.plan.chosen), close = REACH * 0.7, list = centres()
  const dry = (c: { x: number; y: number }) => homes.filter(h => !h.near && h.cell >= 0 && Math.hypot(h.x - c.x, h.y - c.y) < close)
  const pick = list.map((c, i) => ({ c, i })).filter(({ c, i }) => !open.has(i) && !state.never.includes(c.id)).map(q => ({ ...q, homes: dry(q.c) })).sort((a, b) => b.homes.length - a.homes.length)[0]
  if (!pick?.homes.length) return ''
  const step = Math.max(1, Math.floor(pick.homes.length / 12)), now = Date.now()
  const made: SavedReport[] = pick.homes.filter((_, i) => i % step === 0).slice(0, 12).map((h, i) => ({ id: now + i, x: h.x + 12, y: h.y - 9, fenced: 'no', children: 2, kind: 'ditch', note: '', example: true }))
  flyTo(pick.c.x, pick.c.y)
  return addReports(made, pick.c)
}

function text() {
  document.documentElement.lang = state.lang
  drawLabels()
  $('#map').setAttribute('aria-label', t('mapLabel'))
  $('#legend').innerHTML = (['Open', 'Closed', 'Water', 'Home', 'Report'] as const).map(k => `<span><i class="l-${k.toLowerCase()}"></i>${t(`leg${k}`)}</span>`).join('')
  $('#mapbtns').innerHTML = `<button id="whole">${t('showAll')}</button><button id="tourbtn">${t('tour')}</button>`
  $('#whole').onclick = () => { closePopup(); showAll() }
  $('#tourbtn').onclick = tour
  $('#toast .row').innerHTML = `<button class="link" id="here">${t('here')}</button><button class="link" id="stop">${t('cancel')}</button>`
  $('#stop').onclick = () => givePoint(null)
  buildPanel({ report: openSheet, examples: () => void examples(), language: () => setLanguage(state.lang === 'en' ? 'bn' : 'en') })
}
function setLanguage(l: Lang) { endTour(); closePopup(); toast(''); state.lang = l; save(); text() }
export function tour() { endTour(); endTour = startTour(examples) }

export async function start(lang: Lang) {
  state.lang = lang
  text()
  startMap({ centre: showCentre, report: showReport })
  onResult(what => {
    if (what === 'plan') { drawPlan(); $('#tourbtn').hidden = !!state.own }
    refresh()
  })
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return
    if (!$('#sheet').hidden) closeSheet()
    else if (isPlacing()) givePoint(null)
    else { endTour(); closePopup(); toast('') }
  })
  await replan()
}
export const useLanguage = (l: Lang) => { if (l !== state.lang) setLanguage(l) }
