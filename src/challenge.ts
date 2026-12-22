// Five doors, chosen by the visitor before the plan shows its own five.
import { ama } from './ama'
import { flyTo, showAll, showView } from './map'
import { ring } from './life'
import { place } from './places'
import { play } from './sound'
import { centres, side } from './state'
import type { Plan } from './solver'
import { $, count, num, t } from './ui'
import { say } from './words'

const DOORS = 5
let mine: number[] = [], done = false, asked = 0, next = () => {}

const slots = () => Array.from({ length: DOORS }, (_, i) => `<i class="${i < mine.length ? 'on' : ''}"></i>`).join('')
export function startChallenge(toPlan: () => void) {
  next = toPlan; mine = []; done = false; showView({ chosen: [], mine }); showAll()
  $('#try').innerHTML = `<h2>${t('tryTitle')}</h2><div class="slots" id="slots" role="img"></div>
    <p class="big" id="mycount"><b id="mynear">0</b><span>${t('tryCount')}</span></p>
    <div class="row"><button class="primary" id="reveal" disabled>${t('tryReveal')}</button><button class="link" id="hint">${t('tryHint')}</button></div>
    <p class="sub" id="trynote">${t('trySub')}</p><div id="verdict" hidden></div>`
  $('#reveal').onclick = () => void reveal(); $('#hint').onclick = () => void hint()
  paint(); ama(say('tryAma', { p: place.name, n: centres().length }))
}
function paint() {
  $('#slots').innerHTML = slots(); $('#slots').setAttribute('aria-label', say('trySlots', { n: mine.length, k: DOORS }))
  $<HTMLButtonElement>('#reveal').disabled = mine.length < DOORS
}
export async function tapDoor(i: number) {
  if (done) return
  const c = centres()[i]
  if (mine.includes(i)) { mine = mine.filter(x => x !== i); play('drop') }
  else if (mine.length >= DOORS) return ama(say('tryFull'))
  else { mine = [...mine, i]; ring(c.x, c.y, 'blue'); play('door') }
  showView({ chosen: [], mine }); paint()
  const turn = ++asked, [plan] = await side([{ chosen: mine }])
  if (turn !== asked || done) return
  const here = plan.perCentre[mine.indexOf(i)]
  count($('#mynear'), plan.near)
  if (here) ama(here.near >= 1 ? say('tryGood', { c: c.id, n: Math.round(here.near) }) : say('tryNone', { c: c.id }), here.near >= 1 ? 'glad' : 'worried')
  if (mine.length === DOORS) $('#reveal').focus({ preventScroll: true })
}
const best = () => side([{ opt: { k: DOORS, areaCap: 1e9, must: [], never: [] } }, { even: DOORS }])
/** Fly to the neighbourhood of a good site without saying which door it is. */
async function hint() {
  const [plan] = await best(), i = plan.chosen.find(c => !mine.includes(c)); if (i === undefined) return
  const c = centres()[i]; flyTo(c.x + 260, c.y - 200, 13.2); ama(say('tryHintAma', { a: place.area }))
}
async function reveal() {
  done = true; $<HTMLButtonElement>('#reveal').disabled = true
  const [[plan, even], [you]] = await Promise.all([best(), side([{ chosen: mine }])])
  showView({ chosen: plan.chosen, mine }); showAll(700)
  plan.chosen.forEach((i, n) => { const c = centres()[i]; ring(c.x, c.y, 'gold', 500 + n * 260); setTimeout(() => play('door'), 500 + n * 260) })
  const top = Math.max(plan.near, you.near, 1), row = (k: 'you' | 'evenly' | 'thePlan', p: Plan) => `<div class="${k}"><span>${t(k)}</span><i style="--w:${p.near / top}"></i><b>${num(p.near)}</b></div>`
  const tie = you.near >= plan.near - 0.5
  $('#verdict').innerHTML = `<div class="bars">${row('you', you)}${row('evenly', even)}${row('thePlan', plan)}</div><p class="sub">${t('tryBars')}</p>
    <div class="row"><button class="primary" id="toplan">${t('tryNext')}</button><button class="link" id="againtry">${t('tryAgain')}</button></div>`
  $('#verdict').hidden = false; $('#trynote').hidden = $('#slots').hidden = $('#mycount').hidden = $('#hint').hidden = $('#reveal').hidden = true
  $('#toplan').onclick = next; $('#againtry').onclick = () => startChallenge(next)
  ama(tie ? say('tryTie') : say('tryLost', { a: Math.round(you.near), b: Math.round(plan.near) }), tie ? 'glad' : 'calm')
}
