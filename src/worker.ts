// Planning runs here so the page never freezes while a slider moves.
import { applyReports, highWater, type Home, type Report } from './reports'
import { assign, buildProblem, busiestFirst, centresFor, evenSpread, solve, VERSIONS, type Cell, type Centre, type Options, type Plan, type Problem } from './solver'

export interface Setup { type: 'setup'; cells: Cell[]; homes: Home[]; radius: number }
export interface Depth { type: 'depth'; toWater: Float32Array }
export interface Ask { type: 'plan'; id: number; version: string; rise: number; scale: number; centres: Centre[]; reports: Report[]; opt: Options }
export interface Answer { type: 'plan'; id: number; plan: Plan; nearChildren: number; ranks: number[] }
export interface Even { type: 'even'; id: number; near: number; walk: number; plan: Plan | null; busy: number }
/** Extra questions about the same homes: score these sites, or solve with other options. */
export type Job = { chosen: number[] } | { opt: Partial<Options> } | { even: number } | { goal: number; most: number; areaCap: number }
export interface SideAsk { type: 'side'; id: number; jobs: Job[] }
export interface SideAnswer { type: 'side'; id: number; plans: Plan[] }
export interface Firmness { type: 'firm'; id: number; counts: number[] }

let base: Cell[] = [], homes: Home[] = [], radius = 50, toWater: Float32Array = new Float32Array(0)
let problem: Problem | null = null, version = '', latest = 0

onmessage = ({ data }: MessageEvent<Setup | Depth | Ask | SideAsk>) => {
  if (data.type === 'depth') { toWater = data.toWater; return }
  if (data.type === 'setup') { base = data.cells; homes = data.homes; radius = data.radius; return }
  if (data.type === 'side') {
    const p = problem!
    const plans = data.jobs.map(j => 'chosen' in j ? assign(p, j.chosen) : 'goal' in j ? centresFor(p, j.goal, j.most, j.areaCap) : 'even' in j ? typicalEven({ ...p, opt: { ...p.opt, k: j.even } }).plan : solve({ ...p, opt: { ...p.opt, ...j.opt } }))
    return postMessage({ type: 'side', id: data.id, plans } satisfies SideAnswer)
  }
  latest = data.id
  // Let newer messages arrive first, then skip this one if it is already out of date.
  setTimeout(() => { if (data.id === latest) answer(data) }, 0)
}

/** 200 random even spreads: their average, and the draw closest to it. */
function typicalEven(p: Problem) {
  const draws = Array.from({ length: 200 }, (_, i) => evenSpread(p, i + 1)), mean = (f: (q: Plan) => number) => draws.reduce((s, q) => s + f(q), 0) / draws.length
  const near = mean(q => q.near)
  return { near, walk: mean(q => q.meanWalk), plan: draws.reduce((a, b) => (Math.abs(b.near - near) < Math.abs(a.near - near) ? b : a)) }
}

function answer(ask: Ask) {
  if (!problem || ask.version !== version) {
    const all = ask.scale === 1 ? base : base.map(c => ({ ...c, near: c.near * ask.scale, other: c.other * ask.scale }))
    const now = ask.rise > 0 && toWater.length ? highWater(all, homes, toWater, radius + ask.rise) : { cells: all, homes }
    problem = buildProblem(applyReports(now.cells, now.homes, ask.reports, radius), ask.centres, ask.opt)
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
    postMessage({ type: 'even', id: ask.id, ...typicalEven(p), busy: busiestFirst(p).near } satisfies Even)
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
