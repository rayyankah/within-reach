// Planning runs here so the page never freezes while a slider moves.
import { applyReports, type Home, type Report } from './reports'
import { buildProblem, evenSpread, solve, VERSIONS, type Cell, type Centre, type Options, type Plan, type Problem } from './solver'

export interface Setup { type: 'setup'; cells: Cell[]; homes: Home[]; radius: number }
export interface Ask { type: 'plan'; id: number; version: string; centres: Centre[]; reports: Report[]; opt: Options }
export interface Answer { type: 'plan'; id: number; plan: Plan; nearChildren: number; ranks: number[] }
export interface Even { type: 'even'; id: number; near: number; walk: number }
export interface Firmness { type: 'firm'; id: number; counts: number[] }

let base: Cell[] = [], homes: Home[] = [], radius = 50
let problem: Problem | null = null, version = '', latest = 0

onmessage = ({ data }: MessageEvent<Setup | Ask>) => {
  if (data.type === 'setup') { base = data.cells; homes = data.homes; radius = data.radius; return }
  latest = data.id
  // Let newer messages arrive first, then skip this one if it is already out of date.
  setTimeout(() => { if (data.id === latest) answer(data) }, 0)
}

function answer(ask: Ask) {
  if (!problem || ask.version !== version) {
    problem = buildProblem(applyReports(base, homes, ask.reports, radius), ask.centres, ask.opt)
    version = ask.version
  }
  const p = problem
  p.opt = ask.opt
  const plan = solve(p)
  const order = p.alone!.map((_, i) => i).sort((a, b) => p.alone![b] - p.alone![a] || a - b), ranks: number[] = []
  order.forEach((c, i) => { ranks[c] = i + 1 })
  postMessage({ type: 'plan', id: ask.id, plan, nearChildren: p.cells.reduce((s, c) => s + c.near, 0), ranks } satisfies Answer)
  // The plan is on screen now. The comparison and the nine versions follow in small steps.
  setTimeout(() => {
    if (ask.id !== latest) return
    const draws = Array.from({ length: 200 }, (_, i) => evenSpread(p, i + 1))
    const mean = (f: (q: Plan) => number) => draws.reduce((s, q) => s + f(q), 0) / draws.length
    postMessage({ type: 'even', id: ask.id, near: mean(q => q.near), walk: mean(q => q.meanWalk) } satisfies Even)
  }, 0)
  // One version per turn, so a new request never waits for all nine.
  const counts = new Array(p.centres.length).fill(0)
  const check = (v: number) => setTimeout(() => {
    if (ask.id !== latest) return
    for (const c of solve(buildProblem(p.cells, p.centres, { ...ask.opt, ...VERSIONS[v] })).chosen) counts[c]++
    if (v + 1 < VERSIONS.length) check(v + 1)
    else postMessage({ type: 'firm', id: ask.id, counts } satisfies Firmness)
  }, v ? 0 : 350)
  check(0)
}
