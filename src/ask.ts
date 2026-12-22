// "Ask": a question becomes steps from a fixed list, the steps run here one by one, and the solver supplies every number.
import type { Asked, Step } from '../server/ask'
import { ama } from './ama'
import { flyTo } from './map'
import { ring } from './life'
import { decide, showCentre } from './panel'
import { place } from './places'
import { play } from './sound'
import { areaLimit } from './solver'
import { centres, maxBudget, replan, result, side, state } from './state'
import { $, esc, num, t } from './ui'
import { say, type Key } from './words'

export const askDo: { morning: () => void; examples: () => Promise<string> } = { morning: () => {}, examples: async () => '' }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const names = (l: string[]) => (l.length ? l.join(', ') : say('noOne'))

/** Questions to start with. Their steps are already known, so they run at once and need no AI. */
function ideas(): { q: string; steps: Step[] }[] {
  const w = nextUp()[0], half = Math.max(5, Math.round(state.k / 2)), more = Math.min(maxBudget(), state.k + 10)
  return [
    { q: say('q1', { n: half }), steps: [{ do: 'set_sites', number: half }] },
    ...(w ? [{ q: say('q2', { c: w }), steps: [{ do: 'why_site', site: w } as Step] }] : []),
    ...(more > state.k ? [{ q: say('q3', { a: state.k, b: more }), steps: [{ do: 'compare', numbers: [state.k, more] } as Step] }] : []),
    { q: say('q4'), steps: [{ do: 'explain', topic: 'limits' }] },
  ]
}
export function nextUp(): string[] {
  if (!result) return []
  const { plan, ranks } = result, list = centres()
  return list.map((_, i) => i).filter(i => !plan.chosen.includes(i) && !state.never.includes(list[i].id)).sort((a, b) => ranks[a] - ranks[b]).slice(0, 5).map(i => list[i].id)
}

let busy = false
const asked = new Set<string>()
export function startAsk() {
  if (!$('#log')) {
    $('#ask').innerHTML = `<h2>${t('askTitle')}</h2><div id="log" aria-live="polite"></div><div id="ideas"></div>
      <form id="askform"><input id="askbox" maxlength="400" autocomplete="off" placeholder="${t('askHold')}" aria-label="${t('askTitle')}"><button class="primary" id="asksend">${t('askGo')}</button></form><p class="sub">${t('askNote')}</p>`
    $('#askform').onsubmit = e => { e.preventDefault(); const q = $<HTMLInputElement>('#askbox').value.trim(); if (q) void ask(q) }
  }
  chips(); ama(say('askAma'))
}
function chips() {
  const list = ideas().filter(x => !asked.has(x.q)); $('#ideas').innerHTML = list.map((x, i) => `<button data-i="${i}">${esc(x.q)}</button>`).join('')
  document.querySelectorAll<HTMLButtonElement>('#ideas button').forEach(b => { const x = list[+b.dataset.i!]; b.onclick = () => void ask(x.q, x.steps) })
}

async function ask(q: string, kept?: Step[]) {
  if (busy || !result) return
  busy = true; asked.add(q); $<HTMLInputElement>('#askbox').value = ''; $('#ideas').innerHTML = ''
  const turn = document.createElement('div'); turn.className = 'turn'
  turn.innerHTML = `<p class="q">${esc(q)}</p><ul class="steps">${kept ? '' : `<li class="run">${t('askRead')}</li>`}</ul>`; $('#log').append(turn)
  const steps = turn.querySelector('.steps')!, down = () => turn.scrollIntoView({ behavior: 'smooth', block: 'start' }); down()
  try {
    const list = centres(), open = result.plan.chosen.map(i => list[i].id)
    let a: Asked = { steps: kept ?? [], reply: null }
    if (!kept) {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20_000), body: JSON.stringify({ question: q, place: place.name, k: state.k, max: maxBudget(), open, waiting: list.map(c => c.id).filter(c => !open.includes(c)) }) })
      const j = await r.json().catch(() => ({ error: `Error ${r.status}` })); if (!r.ok) throw new Error(j.error)
      a = j
    }
    steps.innerHTML = kept ? '' : `<li class="done">${t('askUnderstood')}</li>`
    if (!a.steps.length) turn.insertAdjacentHTML('beforeend', `<p class="a">${esc(a.reply ?? say('askNo'))}</p>`)
    for (const s of a.steps) {
      const li = document.createElement('li'); li.className = 'run'; li.textContent = say(`do_${s.do}` as Key, { s: s.site ?? '', n: s.number ?? '', l: (s.numbers ?? []).join(', '), o: say(s.on ? 'on' : 'off') }); steps.append(li); down()
      await wait(350); const html = await perform(s, a.steps.length > 1); li.className = 'done'; play('tap')
      turn.insertAdjacentHTML('beforeend', html); down()
      turn.querySelectorAll<HTMLButtonElement>('[data-morning]').forEach(b => { b.onclick = askDo.morning })
      turn.querySelectorAll<HTMLButtonElement>('[data-k]').forEach(b => { b.onclick = () => { state.k = +b.dataset.k!; void replan().then(() => ama(say('askSet', { n: state.k }))) } })
    }
  } catch (e) { steps.innerHTML = ''; turn.insertAdjacentHTML('beforeend', `<p class="warn">${esc(navigator.onLine ? (/busy|quota/.test((e as Error).message) ? `${(e as Error).message} ${say('askMean')}` : (e as Error).message) : say('offline'))}</p>`) }
  busy = false; chips(); down()
}

const p = (html: string) => `<p class="a">${html}</p>`
async function perform(s: Step, many = false): Promise<string> {
  const before = result!, list = centres(), id = (i: number) => list[i].id, i = s.site ? list.findIndex(c => c.id === s.site) : -1
  const was = before.plan.chosen.map(id), changed = (now: number[]) => ({ in: now.map(id).filter(c => !was.includes(c)), out: was.filter(c => !now.map(id).includes(c)) })
  const limit = (k: number) => (state.fair ? areaLimit(k, new Set(list.map(c => c.area)).size) : 1e9)
  switch (s.do) {
    case 'set_sites': { const k0 = state.k; state.k = s.number!; const a = await replan(); return p(t('aSites', { n: a.plan.chosen.length, a: num(a.plan.near), m: k0, b: num(before.plan.near) })) }
    case 'always_open': case 'leave_out': {
      const a = await decide(s.site!, s.do === 'always_open' ? 'must' : 'never'), d = changed(a.plan.chosen); show(i)
      return p(t('aDecide', { a: num(a.plan.near), b: num(before.plan.near), i: names(d.in), o: names(d.out) }))
    }
    case 'undo_choices': { state.must = []; state.never = []; const a = await replan(); return p(t('aUndo', { a: num(a.plan.near) })) }
    case 'share_limit': { state.fair = !!s.on; const a = await replan(); return p(t('aLimit', { a: num(a.plan.near), b: num(before.plan.near) })) }
    case 'show_site': show(i); return p(t('aShow', { c: s.site! }))
    case 'why_site': {
      const slot = before.plan.chosen.indexOf(i), at = (ids: string[]) => ids.map(n => list.findIndex(c => c.id === n)).filter(x => x >= 0 && x !== i), must = at(state.must), never = at(state.never); show(i)
      if (slot >= 0) {
        const [without] = await side([{ opt: { never: [i, ...never], must } }]), c = before.plan.perCentre[slot]
        return p(t('aWhyOpen', { c: s.site!, n: num(c.near), p: num(c.places), w: num(c.meanWalk), a: num(before.plan.near), b: num(without.near) }))
      }
      const [withIt, alone, free] = await side([{ opt: { must: [i, ...must], never } }, { chosen: [i] }, { opt: { areaCap: 1e9 } }]), d = changed(withIt.chosen)
      return p(t('aWhyWait', { c: s.site!, n: num(alone.near), p: num(alone.places), r: before.ranks[i], t: list.length }) + ' ' + t(num(withIt.near) === num(before.plan.near) ? 'aSwapSame' : 'aSwap', { a: num(before.plan.near), b: num(withIt.near), o: names(d.out) })) + p(t(state.never.includes(s.site!) ? 'aYou' : alone.near < 1 ? 'aNoWater' : state.fair && free.chosen.includes(i) ? 'aCap' : withIt.near >= before.plan.near - 2 ? 'aClose' : 'aReport', { a: place.area }))
    }
    case 'compare': {
      const ks = s.numbers!, plans = await side(ks.map(k => ({ opt: { k, areaCap: limit(k) } }))), top = Math.max(...plans.map(q => q.near), 1)
      const each = (plans[plans.length - 1].near - plans[0].near) / (ks[ks.length - 1] - ks[0])
      return `<div class="bars pickk">${plans.map((q, n) => `<button data-k="${ks[n]}" class="thePlan"><span>${t('aBudget', { n: ks[n] })}</span><i style="--w:${q.near / top}"></i><b>${num(q.near)}</b></button>`).join('')}</div>` + p(t('aCompare', { a: ks[0], b: ks[ks.length - 1], e: each >= 10 ? Math.round(each) : each.toFixed(1) }))
    }
    case 'show_next': { const l = nextUp(); l.forEach((n, x) => { const c = list.find(q => q.id === n)!; ring(c.x, c.y, 'blue', x * 180) }); return p(t('aNext', { l: names(l) })) }
    case 'play_morning': if (many) return `<button class="primary" data-morning>${t('aWatch')}</button>`; setTimeout(askDo.morning, 900); return p(t('aMorning'))
    case 'example_reports': return p(esc((await askDo.examples()) || say('aAlready')))
    case 'explain': return p(t(`x_${s.topic ?? 'how_chosen'}` as Key))
  }
}
function show(i: number) { const c = centres()[i]; if (!c) return; flyTo(c.x, c.y, 13.8); ring(c.x, c.y, 'gold', 700); showCentre(i) }
