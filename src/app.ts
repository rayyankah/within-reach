import { ama } from './ama'
import { askDo, startAsk } from './ask'
import { startChallenge, tapDoor } from './challenge'
import { buildNotes, cells, homes } from './data'
import { addCount, dayTo, hidePhone, listen, showPhone, startDay, stopDay } from './day'
import { readCount } from './kit'
import { startLife } from './life'
import { toLink } from './link'
import { closePopup, drawPlan, flyTo, givePoint, isPlacing, map, REACH, showAll, showRisk, showView, startMap, useFlat } from './map'
import { startMorning, stopMorning } from './morning'
import { drawOpen, openTo, phone, startOpen } from './open'
import { buildPanel, refresh, showCentre } from './panel'
import { openPhoto, photoTo } from './photo'
import { place, placeQuery } from './places'
import { addReports, fromPhoto, openSheet, showReport } from './report-sheet'
import { resultsTo, startResults } from './results'
import { play, setSound, sound } from './sound'
import { centres, onResult, replan, result, scale, state, type SavedReport } from './state'
import { $, num, t, toast } from './ui'
import { say } from './words'

/** The five steps of the work, and three side rooms: the five-door game and the replay belong to choosing, and questions can be asked anywhere. */
export const STEPS = ['find', 'plan', 'open', 'day', 'results'] as const
export type Stop = typeof STEPS[number] | 'try' | 'morning' | 'ask'
const PARENT: Partial<Record<Stop, Stop>> = { try: 'plan', morning: 'plan' }
let at: Stop | null = null

/** What Ama says on the first step. */
function greet() { const near = cells.reduce((n, c) => n + c.near, 0) * scale(); ama(state.reports.length ? say('reportAma2') : say(near < 1 ? 'findAma0' : 'findAma', { p: place.name, n: num(near) })) }

/** Move to one step. Each one sets up the map for what it shows. */
export function go(to: Stop) {
  if (at === 'morning') stopMorning()
  if (at === 'day') { stopDay(); hidePhone() }
  at = to; document.body.dataset.stop = to; closePopup(); $('#panel').scrollTo({ top: 0 })
  document.querySelectorAll<HTMLElement>('#stops button').forEach(b => b.setAttribute('aria-current', b.dataset.go === (PARENT[to] ?? to) ? 'step' : 'false'))
  showRisk(false)
  if (to === 'try') return startChallenge(() => go('plan'))
  if (to === 'morning') return startMorning()
  if (to === 'day') return startDay()
  showView(null)
  if (to === 'plan' && result) { showAll(); ama(say('planAma', { k: state.k, n: num(result.plan.near) })) }
  if (to === 'find') showRisk(true)
  if (to === 'find') { showView({ chosen: [] }); showAll(); greet() }
  if (to === 'open') startOpen()
  if (to === 'results') startResults()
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
  const url = `${location.origin}/${placeQuery()}${toLink(state)}`
  try { await navigator.clipboard.writeText(url); toast(say('shared')) } catch { history.replaceState(null, '', url); toast(say('sharedBar')) }
}

export async function start(first: Stop) {
  $('#map').setAttribute('aria-label', t('mapLabel', { p: place.name }))
  $('#legend').innerHTML = (['Open', 'Risk', 'Closed', 'Water', 'Home', 'Report'] as const).map(k => `<span class="k-${k.toLowerCase()}"><i class="l-${k.toLowerCase()}"></i>${t(`leg${k}`)}</span>`).join('')
  $('#stops').innerHTML = STEPS.map((s, i) => `<button data-go="${s}"><i>${i + 1}</i><span>${t(`stop_${s}`)}</span></button>`).join('')
  document.querySelectorAll<HTMLElement>('#stops button, #askany').forEach(b => { b.onclick = () => { play('tap'); go(b.dataset.go as Stop) } })
  $('#where').textContent = `${place.name}, ${place.country}`
  const speaker = () => { $('#sound').textContent = say(sound ? 'soundOn' : 'soundOff'); $('#sound').setAttribute('aria-pressed', String(sound)) }
  $('#sound').onclick = () => { setSound(!sound); speaker(); play('tap') }; speaker()
  $('#toast .row').innerHTML = `<button class="link" id="here">${t('here')}</button><button class="link" id="stop">${t('cancel')}</button>`
  $('#stop').onclick = () => { givePoint(null); toast('') }
  buildPanel({ find: greet, five: () => go('try'), report: openSheet, photo: () => openPhoto(), examples: () => void examples(), share: () => void share() })
  photoTo.map = s => { if (at !== 'find') go('find'); fromPhoto(s) }
  askDo.morning = () => go('morning'); askDo.examples = examples
  // Each stop ends with the way to the next one.
  for (const [from, to] of [['find', 'try'], ['plan', 'morning'], ['morning', 'open']] as const) {
    const b = document.createElement('button'); b.className = 'primary onward'; b.textContent = t(`on_${from}`); b.onclick = () => go(to); $(`#go-${from}`).replaceWith(b)
  }
  openTo.next = () => go('day'); dayTo.next = () => go('results'); resultsTo.plan = () => go('plan'); phone.show = id => { if (at !== 'day') go('day'); showPhone(id) }
  startMap({ centre: i => (at === 'try' ? void tapDoor(i) : at === 'morning' || at === 'day' ? undefined : showCentre(i)), report: showReport })
  startLife(); listen()
  // A browser that runs low on memory can switch its graphics off. The plan is saved, so the page comes back on the same step with a map that needs no 3D graphics.
  map.getCanvas().addEventListener('webglcontextlost', () => {
    setTimeout(() => { if (map.getCanvas().getContext('webgl2')?.isContextLost()) { useFlat(); location.href = `${placeQuery()}&go=${at ?? 'find'}` } }, 1500)
  })
  onResult(what => { if (what === 'plan') { drawPlan(); if (at === 'open') drawOpen() } refresh() })
  addEventListener('keydown', e => { if (e.key === 'Escape' && isPlacing()) { givePoint(null); toast('') } else if (e.key === 'Escape') closePopup() })
  if (buildNotes?.guessed) toast(say('guessed'))
  await replan()
  const sent = readCount(location.hash) // a caregiver's link: add the count and show the morning
  if (sent) { history.replaceState(null, '', placeQuery()); go('day'); addCount(sent) } else go(first)
}
