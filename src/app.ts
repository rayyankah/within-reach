import { ama } from './ama'
import { askDo, startAsk } from './ask'
import { startChallenge, tapDoor } from './challenge'
import { homes } from './data'
import { startLife } from './life'
import { toLink } from './link'
import { closePopup, drawPlan, flyTo, givePoint, isPlacing, map, REACH, showAll, showView, startMap } from './map'
import { startMorning, stopMorning } from './morning'
import { buildPanel, refresh, showCentre } from './panel'
import { openPhoto, photoTo } from './photo'
import { place } from './places'
import { addReports, fromPhoto, openSheet, showReport } from './report-sheet'
import { play, setSound, sound } from './sound'
import { centres, onResult, replan, result, state, type SavedReport } from './state'
import { $, num, t, toast } from './ui'
import { say } from './words'

export const STOPS = ['try', 'plan', 'morning', 'report', 'ask'] as const
export type Stop = typeof STOPS[number]
let at: Stop | null = null

/** Move to one of the five stops. Each one sets up the map for what it shows. */
export function go(to: Stop) {
  if (at === 'morning') stopMorning()
  at = to; document.body.dataset.stop = to; closePopup(); $('#panel').scrollTo({ top: 0 })
  document.querySelectorAll<HTMLElement>('#stops button').forEach(b => b.setAttribute('aria-current', b.dataset.go === to ? 'step' : 'false'))
  if (to === 'try') return startChallenge(() => go('plan'))
  if (to === 'morning') return startMorning()
  showView(null)
  if (to === 'plan' && result) { showAll(); ama(say('planAma', { k: state.k, n: num(result.plan.near) })) }
  if (to === 'report') ama(say(state.reports.length ? 'reportAma2' : 'reportAma'))
  if (to === 'ask') startAsk()
}

/** Twelve made-up reports around one closed site, to show how reports move the plan. */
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

async function share() {
  const url = `${location.origin}/?place=${place.key}${toLink(state)}`
  try { await navigator.clipboard.writeText(url); toast(say('shared')) } catch { history.replaceState(null, '', url); toast(say('sharedBar')) }
}

export async function start(first: Stop) {
  $('#map').setAttribute('aria-label', t('mapLabel', { p: place.name }))
  $('#legend').innerHTML = (['Open', 'Closed', 'Water', 'Home', 'Report'] as const).map(k => `<span><i class="l-${k.toLowerCase()}"></i>${t(`leg${k}`)}</span>`).join('')
  $('#stops').innerHTML = STOPS.map((s, i) => `<button data-go="${s}"><i>${i + 1}</i><span>${t(`stop_${s}`)}</span></button>`).join('')
  document.querySelectorAll<HTMLElement>('#stops button').forEach(b => { b.onclick = () => { play('tap'); go(b.dataset.go as Stop) } })
  $('#where').textContent = `${place.name}, ${place.country}`
  const speaker = () => { $('#sound').textContent = say(sound ? 'soundOn' : 'soundOff'); $('#sound').setAttribute('aria-pressed', String(sound)) }
  $('#sound').onclick = () => { setSound(!sound); speaker(); play('tap') }; speaker()
  $('#toast .row').innerHTML = `<button class="link" id="here">${t('here')}</button><button class="link" id="stop">${t('cancel')}</button>`
  $('#stop').onclick = () => { givePoint(null); toast('') }
  buildPanel({ report: openSheet, photo: () => openPhoto(), examples: () => void examples(), share: () => void share() })
  photoTo.map = s => { if (at !== 'report') go('report'); fromPhoto(s) }
  askDo.morning = () => go('morning'); askDo.examples = examples
  // Each stop ends with the way to the next one.
  for (const [from, to] of [['plan', 'morning'], ['morning', 'report'], ['report', 'ask']] as const) {
    const b = document.createElement('button'); b.className = 'primary onward'; b.textContent = t(`on_${from}`); b.onclick = () => go(to); $(`#go-${from}`).replaceWith(b)
  }
  startMap({ centre: i => (at === 'try' ? void tapDoor(i) : at === 'morning' ? undefined : showCentre(i)), report: showReport })
  startLife()
  // A browser that runs low on memory can switch its graphics off. The plan is saved, so loading again brings everything back.
  map.getCanvas().addEventListener('webglcontextlost', () => {
    setTimeout(() => { if (map.getCanvas().getContext('webgl2')?.isContextLost()) { toast(say('lostMap')); $('#toast p').insertAdjacentHTML('beforeend', ` <a href="">${t('again')}</a>`) } }, 3000)
  })
  onResult(what => { if (what === 'plan') drawPlan(); refresh() })
  addEventListener('keydown', e => { if (e.key === 'Escape' && isPlacing()) { givePoint(null); toast('') } else if (e.key === 'Escape') closePopup() })
  await replan()
  go(first)
}
