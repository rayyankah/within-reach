// Step 5: what a month of mornings says, which centres need a visit, and a letter for the people who pay.
import { ama } from './ama'
import { toCsv } from './csv'
import { today, type Count } from './kit'
import { copy, languageBox } from './message'
import { place } from './places'
import { rng, type Plan } from './solver'
import { centres, result, state } from './state'
import { $, download, esc, money, num, t } from './ui'
import { say } from './words'

export const TARGET = 0.8 // the attendance target of the Anchal programme (Injury Prevention, 2022)
export interface Row { id: string; days: number; rate: number; young: number | null; older: number | null; checks: number; walk: number }
export interface Month { rows: Row[]; rate: number; young: number; older: number; checks: number; minutes: number; daily: { d: string; rate: number }[] }

/** Add up the counts. A child who is at home with an adult is accounted for, but is not counted as attending. */
export function addUp(counts: Count[], walks: Map<string, number>): Month {
  const by = new Map<string, Count[]>(), days = new Map<string, [number, number]>(); let H = 0, E = 0, yh = 0, ye = 0, checks = 0; const mins: number[] = []
  for (const c of counts) { by.set(c.c, [...(by.get(c.c) ?? []), c]); const d = days.get(c.d) ?? [0, 0]; days.set(c.d, [d[0] + c.h, d[1] + c.e]); H += c.h; E += c.e; yh += c.y[0]; ye += c.y[1]; checks += lateOf(c); if (c.m) mins.push(c.m) }
  const part = (a: number, b: number) => (b ? a / b : null)
  const rows = [...by].map(([id, l]): Row => { const s = (f: (c: Count) => number) => l.reduce((n, c) => n + f(c), 0); return { id, days: l.length, rate: part(s(c => c.h), s(c => c.e)) ?? 0, young: part(s(c => c.y[0]), s(c => c.y[1])), older: part(s(c => c.h - c.y[0]), s(c => c.e - c.y[1])), checks: s(lateOf), walk: walks.get(id) ?? 0 } }).sort((a, b) => a.rate - b.rate)
  mins.sort((a, b) => a - b)
  return { rows, rate: part(H, E) ?? 0, young: part(yh, ye) ?? 0, older: part(H - yh, E - ye) ?? 0, checks, minutes: mins[Math.floor(mins.length / 2)] ?? 0, daily: [...days].sort((a, b) => a[0].localeCompare(b[0])).map(([d, [h, e]]) => ({ d, rate: h / e })) }
}
const lateOf = (c: Count) => c.w + c.q + c.l

/** Twenty-four made-up mornings. Children who walk further and the youngest come less often, as the 2022 study describes. */
export function sampleMonth(plan: Plan): Count[] {
  const r = rng(5), out: Count[] = [], days: string[] = [], d = new Date()
  while (days.length < 24) { d.setDate(d.getDate() - 1); if (d.getDay() !== 5) days.unshift(today(d)) } // six days a week
  plan.perCentre.forEach(c => {
    const e = Math.max(8, Math.round(Math.min(25, c.places) * (0.8 + r() * 0.2))), young = Math.round(e * 0.36), base = 0.95 - (c.meanWalk / 500) * 0.24 - r() * 0.12
    for (const day of days) {
      const wet = rng(day.charCodeAt(9) * 31 + day.charCodeAt(8))() < 0.12 ? 0.16 : 0, some = (n: number, p: number) => Array.from({ length: n }, () => r()).filter(x => x < p).length
      const yh = some(young, base - 0.17 - wet), oh = some(e - young, base + 0.03 - wet), away = e - yh - oh
      out.push({ c: c.id, d: day, t: 13 * 60, e, h: yh + oh, w: away, q: 0, l: 0, y: [yh, young], m: away ? 2 + Math.floor(r() * 12) : 0, sample: true })
    }
  })
  return out
}
/** What to do about a centre, from fixed rules. */
function advice(r: Row): string {
  if (r.walk > 260 && r.rate < TARGET) return t('doWalk', { w: Math.round(r.walk) })
  if (r.young !== null && r.older !== null && r.older - r.young > 0.12) return t('doYoung')
  return t(r.rate < TARGET ? 'doTalk' : 'doFine')
}
const pct = (n: number) => `${Math.round(n * 100)}%`

export function startResults() {
  if (!result) return
  const real = state.counts.filter(c => !c.sample), example = real.length < 3, walks = new Map(result.plan.perCentre.map(c => [c.id, c.meanWalk]))
  const counts = example ? sampleMonth(result.plan) : real, m = addUp(counts, walks), weak = m.rows.filter(r => r.rate < TARGET).slice(0, 4), cost = result.plan.chosen.length * state.cost
  const facts: Record<string, string> = { centres: num(m.rows.length), places: num(m.rows.length * 25), attendance: pct(m.rate), young: pct(m.young), older: pct(m.older), checks: num(m.checks), minutes: `${num(m.minutes)} minutes`, cost: money(cost), place: place.name, ...(weak.length ? { visit: new Intl.ListFormat('en').format(weak.slice(0, 3).map(r => r.id)) } : {}) }
  $('#results').innerHTML = `<h2>${t('resTitle')}</h2><p class="${example ? 'warn' : 'sub'}">${t(example ? 'resExample' : 'resReal', { n: num(counts.length) })}</p>
    <p class="big"><b>${pct(m.rate)}</b><span>${t('resRate')}</span></p>${line(m)}
    <div class="bars"><div class="evenly"><span>${t('resYoung')}</span><i style="--w:${m.young}"></i><b>${pct(m.young)}</b></div><div class="evenly"><span>${t('resOlder')}</span><i style="--w:${m.older}"></i><b>${pct(m.older)}</b></div></div><p class="sub">${t('resYoungWhy')}</p>
    <p>${t('resChecks', { n: num(m.checks), m: num(m.minutes) })}</p>
    <h3>${t('resVisit')}</h3><ul class="list plain">${(weak.length ? weak : m.rows.slice(0, 3)).map(r => `<li><b>${esc(r.id)}: ${pct(r.rate)}</b><span>${advice(r)}</span></li>`).join('')}</ul>
    <h3>${t('letTitle')}</h3><p class="sub">${t('letLead')}</p><form id="letform" class="row">${languageBox('letlang', 'English')}<button class="primary">${t('letGo')}</button></form><div id="letout" aria-live="polite"></div>
    <div class="stack"><button id="rescsv">${t('resCsv')}</button><button id="nextyear">${t('resNext')}</button></div>`
  $('#rescsv').onclick = () => download(`mornings-${place.name}.csv`, toCsv([['centre', 'date', 'enrolled', 'here', 'at_home_or_coming', 'not_known', 'ages_1_2_here', 'ages_1_2_enrolled', 'minutes_until_known', 'made_up'], ...counts.map(c => [c.c, c.d, c.e, c.h, c.w, c.q + c.l, c.y[0], c.y[1], c.m ?? '', c.sample ? 'yes' : 'no'])]))
  $('#nextyear').onclick = () => resultsTo.plan()
  $('#letform').onsubmit = e => { e.preventDefault(); void letter($<HTMLInputElement>('#letlang').value.trim() || 'English', facts, example, m.rate < TARGET) }
  ama(say('resAma'))
}
export const resultsTo = { plan: () => {} }

const day = (d?: string) => (d ? new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '')
/** Daily attendance, with the target as a dashed line. */
function line(m: Month) {
  const W = 340, H = 104, low = Math.min(0.5, ...m.daily.map(d => Math.floor(d.rate * 10) / 10)), n = m.daily.length, x = (i: number) => (n > 1 ? (i / (n - 1)) * (W - 8) + 4 : W / 2), y = (v: number) => H - 8 - ((v - low) / (1 - low)) * (H - 18)
  return `<svg class="chart" viewBox="0 0 ${W} ${H + 18}" role="img" aria-label="${t('resChart', { n, a: pct(Math.min(...m.daily.map(d => d.rate))), b: pct(Math.max(...m.daily.map(d => d.rate))) })}">
    <line x1="4" x2="${W - 4}" y1="${y(TARGET)}" y2="${y(TARGET)}" class="goal"/><text x="4" y="${y(TARGET) - 6}">${t('resGoal')}</text>
    <text x="${W - 4}" y="${y(1) + 4}" text-anchor="end">100%</text><text x="${W - 4}" y="${y(low) + 2}" text-anchor="end">${pct(low)}</text>
    <polyline points="${m.daily.map((d, i) => `${x(i).toFixed(1)},${y(d.rate).toFixed(1)}`).join(' ')}"/>${m.daily.map((d, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(d.rate).toFixed(1)}" r="3"><title>${d.d}: ${pct(d.rate)}</title></circle>`).join('')}
    <text x="4" y="${H + 14}">${day(m.daily[0]?.d)}</text><text x="${W - 4}" y="${H + 14}" text-anchor="end">${day(m.daily[n - 1]?.d)}</text></svg>`
}

async function letter(language: string, facts: Record<string, string>, sample: boolean, below: boolean) {
  const out = $('#letout'); out.innerHTML = `<p class="busy">${t('letBusy')}</p>`
  try {
    const r = await fetch('/api/write', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ job: 'letter', language, facts: Object.keys(facts), sample, below }), signal: AbortSignal.timeout(55_000) })
    const j = await r.json().catch(() => ({ error: `Error ${r.status}` })); if (!r.ok) throw new Error(j.error); if (!$('#letout')) return
    const plain = String(j.text).replace(/\{(\w+)\}/g, (_, k) => facts[k] ?? ''), rich = esc(j.text).replace(/\{(\w+)\}/g, (_, k) => `<mark>${esc(facts[k] ?? '')}</mark>`)
    $('#letout').innerHTML = `<div class="letter" dir="auto">${rich.split(/\n+/).map(x => `<p>${x}</p>`).join('')}</div><p class="sub">${t('letNote')}</p><div class="row"><button class="primary" id="letcopy">${t('letCopy')}</button></div>`
    $('#letcopy').onclick = () => void copy(plain)
  } catch (e) { if ($('#letout')) $('#letout').innerHTML = `<p class="warn">${esc(navigator.onLine ? (e as Error).message : say('offline'))}</p>` }
}
