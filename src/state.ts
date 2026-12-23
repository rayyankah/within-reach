import { cells, demoCentres, homes, nearMetres } from './data'
import { areaLimit, DEFAULTS, type Centre, type Options, type Plan } from './solver'
import { fromLink } from './link'
import type { Count } from './kit'
import { highWater, type Report } from './reports'
import { homeWater, measure, paintFlood } from './high-water'
import { place } from './places'
import { isSecret, newSecret } from './desk'
import type { Work } from './work'
import type { Answer, Ask, Even, Firmness, Job, Setup, SideAnswer, SideAsk } from './worker'

export interface SavedReport extends Report { id: number; kind: string | null; note: string; example?: boolean }
interface Stored { k: number; fair: boolean; must: string[]; never: string[]; reports: SavedReport[]; own: Centre[] | null; cost: number; rainAt: number; work: Record<string, Work>; counts: Count[]; kids: number | null; desk: string }

/** What one centre cost to run for a year in a study of 1,554 centres in rural Bangladesh, in 2015 US dollars (Injury Epidemiology, 2021). */
export const COST = 416
const KEY = `within-reach/1/${place.key}`
const fresh = (): Stored => ({ k: 20, fair: true, must: [], never: [], reports: [], own: null, cost: COST, rainAt: 35, work: {}, counts: [], kids: null, desk: '' })
function restore(): Stored {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return s && Array.isArray(s.reports) && Array.isArray(s.must) && Array.isArray(s.never) ? { ...fresh(), ...s } : fresh()
  } catch { return fresh() }
}
export const state: Stored = { ...restore(), ...fromLink(location.hash) }
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* private mode: keep working without saving */ } }

/** The key that this office shares with its caregivers' phones, made once for each place and never sent to a server. */
export function deskKey() { if (!isSecret(state.desk)) { state.desk = newSecret(); save() } return state.desk }

/** Children aged 1 to 4 on the map before anybody corrected the number, and what one of them stands for after a correction. */
export const counted = cells.reduce((n, c) => n + c.near + c.other, 0)
export const scale = () => (state.kids ? state.kids / counted : 1)

export const centres = () => state.own ?? demoCentres
export const unionLimit = () => areaLimit(state.k, new Set(centres().map(c => c.area)).size)
export const maxBudget = () => Math.min(60, centres().length)

export let result: Answer | null = null
export let even: { near: number; walk: number; plan: Plan | null; busy: number } = { near: 0, walk: 0, plan: null, busy: 0 } // average of 200 random even spreads
export let firm: number[] | null = null
let listener: (what: 'plan' | 'even' | 'firm') => void = () => {}
export const onResult = (f: typeof listener) => { listener = f }

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
worker.postMessage({ type: 'setup', cells, homes, radius: nearMetres } satisfies Setup)
/** How many metres the water's edge has moved out. A question for this visit only, so it is never saved. */
export let rise = 0
/** The children beside water right now, counting the wider water. */
export let cellsNow = cells
export async function setRise(m: number) {
  rise = m
  if (m > 0) { const first = !homeWater.length; await measure(); if (first) worker.postMessage({ type: 'depth', toWater: homeWater }) }
  if (rise !== m) return null // moved on while the map was being measured
  cellsNow = m ? highWater(cells, homes, homeWater, nearMetres + m).cells : cells
  if (homeWater.length) paintFlood(m)
  return replan()
}
let id = 0
let waiting: ((a: Answer) => void)[] = []
const sides = new Map<number, (p: Plan[]) => void>()
let sideId = 0
/** Score a set of sites, or solve again with other options, without changing the plan on screen. */
export const side = (jobs: Job[]) => new Promise<Plan[]>(ok => { sides.set(++sideId, ok); worker.postMessage({ type: 'side', id: sideId, jobs } satisfies SideAsk) })
worker.onmessage = ({ data }: MessageEvent<Answer | Even | Firmness | SideAnswer>) => {
  if (data.type === 'side') { sides.get(data.id)?.(data.plans); sides.delete(data.id); return }
  if (data.id !== id) return
  if (data.type === 'even') { even = data; listener('even'); return }
  if (data.type === 'firm') { firm = data.counts; listener('firm'); return }
  result = data; firm = null
  listener('plan')
  const done = waiting; waiting = []
  done.forEach(ok => ok(data))
}

/** Ask for a new plan. If a newer request overtakes this one, both resolve with the newer plan. */
export function replan(): Promise<Answer> {
  save()
  const list = centres(), index = new Map(list.map((c, i) => [c.id, i])), pick = (ids: string[]) => ids.flatMap(n => index.get(n) ?? [])
  const opt: Options = { ...DEFAULTS, k: Math.min(state.k, list.length), areaCap: state.fair ? unionLimit() : 1e9, must: pick(state.must), never: pick(state.never) }
  const reports = state.reports.map(({ x, y, fenced, children }) => ({ x, y, fenced, children }))
  worker.postMessage({ type: 'plan', id: ++id, version: JSON.stringify([reports, list, state.kids, rise]), rise, scale: scale(), centres: list, reports, opt } satisfies Ask)
  return new Promise(ok => { waiting.push(ok) })
}
