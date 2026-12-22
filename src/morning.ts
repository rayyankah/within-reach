// One morning, 9:00 to 13:00, under three plans.
import { ama } from './ama'
import { arrived, isRunning, run, scene, setScene, setTime, type Scene } from './life'
import { closePopup, showAll, showView } from './map'
import { play } from './sound'
import { even, result } from './state'
import { $, num, t } from './ui'
import { say } from './words'

type Which = 'plan' | 'even' | 'none'
let which: Which = 'plan', s: Scene, time = 0
const clock = (x: number) => { const m = Math.round((x * 240) / 5) * 5; return `${9 + Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` }

export function startMorning() {
  $('#clockwork').innerHTML = `<h2>${t('mornTitle')}</h2>
    <div class="pick" role="group">${(['plan', 'even', 'none'] as const).map(w => `<button data-w="${w}">${t(`morn_${w}`)}</button>`).join('')}</div>
    <p class="clock" id="clock" aria-hidden="true">9:00</p>
    <div class="play"><button class="round" id="playbtn"></button><input type="range" id="scrub" min="0" max="1000" value="0" aria-label="${t('mornScrub')}"></div>
    <div class="two"><p class="gold"><b id="in">0</b><span>${t('mornIn')}</span></p><p class="red"><b id="outn">0</b><span>${t('mornOut')}</span></p></div>
    <p class="sub" id="each"></p><p class="sub">${t('mornNote')}</p>`
  document.querySelectorAll<HTMLButtonElement>('#morning [data-w]').forEach(b => { b.onclick = () => choose(b.dataset.w as Which) })
  $('#playbtn').onclick = () => { run(!isRunning(), tick); face() }
  $<HTMLInputElement>('#scrub').oninput = e => { run(false); time = +(e.target as HTMLInputElement).value / 1000; setTime(time); paint(); face() }
  closePopup(); showAll(); choose('plan')
}
function choose(w: Which) {
  which = w; const plan = w === 'plan' ? result?.plan ?? null : w === 'even' ? even.plan : null
  document.querySelectorAll<HTMLElement>('#morning [data-w]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.w === w)))
  showView({ chosen: plan?.chosen ?? [] })
  s = scene(plan); time = 0; setScene(s); setTime(0); run(true, tick); face(); paint()
  $('#each').textContent = s.each > 1 ? say('mornEach', { n: s.each }) : say('mornOne')
  ama(say(`mornAma_${w}`), w === 'none' ? 'worried' : 'calm')
}
function tick(x: number) {
  const before = time; time = x; paint()
  if (Math.floor(before * 30) !== Math.floor(x * 30) && x < 0.4 && which !== 'none') play('tap')
  if (x >= 1) { face(); ama(which === 'none' ? say('mornEnd_none', { n: num(s.without) }) : say('mornEnd', { a: num(s.served), b: num(s.without) }), which === 'plan' ? 'glad' : 'worried') }
}
function paint() {
  $('#clock').textContent = clock(time); $<HTMLInputElement>('#scrub').value = String(Math.round(time * 1000))
  const lights = s.dots.reduce((n, d) => n + (d.to && d.near ? 1 : 0), 0) || 1
  $('#in').textContent = num((arrived(s, time) / lights) * s.served); $('#outn').textContent = num(s.without)
}
const face = () => { const on = isRunning(); $('#playbtn').innerHTML = on ? '<svg viewBox="0 0 20 20"><path d="M5 3h4v14H5zM11 3h4v14h-4z"/></svg>' : '<svg viewBox="0 0 20 20"><path d="M5 2.500v15l12-7.500z"/></svg>'; $('#playbtn').setAttribute('aria-label', say(on ? 'pause' : 'playIt')) }
export const stopMorning = () => { run(false); setScene(null) }
