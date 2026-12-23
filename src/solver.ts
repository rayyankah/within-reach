// Which closed centres should reopen first?
//
// Choose K centres (25 places each) and give the places to children, so that
// children living beside water come first and walks stay short.
// AI does not take part in this decision. The same input always gives the same plan.

export interface Cell { x: number; y: number; near: number; other: number } // metres; children aged 1-4
export interface Centre { id: string; x: number; y: number; area: string; kind?: string } // kind: school, hall, worship, yard...
export interface Options {
  k: number
  capacity: number     // children per centre
  maxWalk: number      // metres on the ground, home to centre
  detour: number       // walking distance / straight-line distance
  waterWeight: number  // how much more a place counts for a child beside water
  areaCap: number      // most centres one union may get
  must?: number[]      // centres the officer has decided to open
  never?: number[]     // centres the officer has ruled out
}
export const DEFAULTS: Options = { k: 20, capacity: 25, maxWalk: 500, detour: 1.25, waterWeight: 3, areaCap: Infinity }

/** Most sites one local area may get: about 15% of the budget, but never so few that the budget cannot be spent. */
export const areaLimit = (k: number, areas: number) => Math.max(2, Math.ceil(k * 0.15), Math.ceil((1.5 * k) / areas))

interface Pair { cell: number; near: boolean; walk: number; value: number }
export interface Problem { cells: Cell[]; centres: Centre[]; pairs: Pair[][]; opt: Options; score?: (chosen: number[]) => number; alone?: number[] }
export interface CentreResult { id: string; places: number; near: number; meanWalk: number; reachable: number; reachableNear: number }
/** n places at the site in `slot` go to children living in `cell`. */
export interface Flow { cell: number; slot: number; n: number; near: boolean }
export interface Plan { flows: Flow[]; chosen: number[]; value: number; places: number; near: number; meanWalk: number; perCentre: CentreResult[] }

/** Value of giving one place to one child. A walk at the limit is worth half a walk of zero. */
export function placeValue(walk: number, near: boolean, o: Options): number {
  return (near ? o.waterWeight : 1) * (1 - 0.5 * (walk / o.maxWalk))
}

export function buildProblem(cells: Cell[], centres: Centre[], opt: Options): Problem {
  const reach = opt.maxWalk / opt.detour + 1
  const pairs = centres.map(c => {
    const out: Pair[] = []
    cells.forEach((h, i) => {
      if (Math.abs(h.x - c.x) > reach || Math.abs(h.y - c.y) > reach) return // too far, skip the slower check
      const walk = Math.hypot(h.x - c.x, h.y - c.y) * opt.detour
      if (walk > opt.maxWalk) return
      if (h.near > 0) out.push({ cell: i, near: true, walk, value: placeValue(walk, true, opt) })
      if (h.other > 0) out.push({ cell: i, near: false, walk, value: placeValue(walk, false, opt) })
    })
    return out
  })
  return { cells, centres, pairs, opt }
}

/** Hand out places for a fixed set of centres, best child-centre pair first. */
export function assign(p: Problem, chosen: number[]): Plan {
  const all: (Pair & { slot: number })[] = []
  chosen.forEach((c, slot) => { for (const q of p.pairs[c]) all.push({ ...q, slot }) })
  all.sort((a, b) => b.value - a.value || a.cell - b.cell || a.slot - b.slot)
  const room = chosen.map(() => p.opt.capacity)
  const left = new Map<number, number>()
  const res = chosen.map(c => ({ places: 0, near: 0, walk: 0, c }))
  const flows: Flow[] = []
  let value = 0
  for (const q of all) {
    if (room[q.slot] <= 0) continue
    const key = q.cell * 2 + (q.near ? 1 : 0)
    const have = left.get(key) ?? (q.near ? p.cells[q.cell].near : p.cells[q.cell].other)
    const n = Math.min(have, room[q.slot])
    if (n <= 0) continue
    left.set(key, have - n); room[q.slot] -= n
    const r = res[q.slot]
    r.places += n; r.walk += n * q.walk; if (q.near) r.near += n
    value += n * q.value
    flows.push({ cell: q.cell, slot: q.slot, n, near: q.near })
  }
  const sum = (f: (r: typeof res[0]) => number) => res.reduce((t, r) => t + f(r), 0)
  const places = sum(r => r.places)
  return {
    flows, chosen, value, places, near: sum(r => r.near), meanWalk: places ? sum(r => r.walk) / places : 0,
    perCentre: res.map(r => {
      let reachable = 0, reachableNear = 0
      for (const q of p.pairs[r.c]) { const n = q.near ? p.cells[q.cell].near : p.cells[q.cell].other; reachable += n; if (q.near) reachableNear += n }
      return { id: p.centres[r.c].id, places: r.places, near: r.near, meanWalk: r.places ? r.walk / r.places : 0, reachable, reachableNear }
    }),
  }
}

/**
 * Fast scoring of many candidate sets. Centres that share no homes cannot affect
 * each other, so a set is split into clusters and each cluster is scored once.
 * Gives the same value as assign(); a test checks that.
 */
export function scorer(p: Problem): (chosen: number[]) => number {
  const flat = p.pairs.flatMap((l, c) => l.map(q => ({ key: q.cell * 2 + (q.near ? 1 : 0), value: q.value, c })))
  flat.sort((a, b) => b.value - a.value || a.key - b.key || a.c - b.c)
  const key = Int32Array.from(flat, q => q.key), val = Float64Array.from(flat, q => q.value), who = Int32Array.from(flat, q => q.c)
  const ranks: number[][] = p.centres.map(() => [])
  flat.forEach((q, i) => ranks[q.c].push(i))
  const cellOf: Set<number>[] = p.pairs.map(l => new Set(l.map(q => q.cell)))
  const span = 2 * p.opt.maxWalk / p.opt.detour
  const touch = p.centres.map((a, i) => p.centres.map((b, j) => {
    if (i === j || Math.hypot(a.x - b.x, a.y - b.y) > span) return false
    for (const c of cellOf[i]) if (cellOf[j].has(c)) return true
    return false
  }))
  const supply = Float64Array.from({ length: p.cells.length * 2 }, (_, i) => (i % 2 ? p.cells[i >> 1].near : p.cells[i >> 1].other))
  const left = new Float64Array(supply.length), room = new Float64Array(p.centres.length)
  const cache = new Map<string, number>()
  const cluster = (cs: number[]): number => {
    const id = cs.join(','), hit = cache.get(id)
    if (hit !== undefined) return hit
    const idx = Int32Array.from(cs.flatMap(c => ranks[c])).sort()
    for (const c of cs) { room[c] = p.opt.capacity; for (const i of ranks[c]) left[key[i]] = supply[key[i]] }
    let v = 0
    for (const i of idx) {
      const n = Math.min(left[key[i]], room[who[i]])
      if (n > 0) { left[key[i]] -= n; room[who[i]] -= n; v += n * val[i] }
    }
    cache.set(id, v)
    return v
  }
  return chosen => {
    const todo = new Set(chosen); let total = 0
    for (const start of chosen) {
      if (!todo.delete(start)) continue
      const group = [start]
      for (let i = 0; i < group.length; i++) for (const c of todo) if (touch[group[i]][c]) { todo.delete(c); group.push(c) }
      total += cluster(group.sort((a, b) => a - b))
    }
    return total
  }
}

function areaOk(p: Problem, chosen: number[], add: number, drop = -1): boolean {
  if (!Number.isFinite(p.opt.areaCap)) return true
  const a = p.centres[add].area
  return chosen.filter(c => c !== drop && p.centres[c].area === a).length < p.opt.areaCap
}

/** Greedy choice, then swap one centre at a time while the plan improves. */
export function solve(p: Problem, maxRounds = 6, kicks = 12): Plan {
  const n = p.centres.length, k = Math.min(p.opt.k, n)
  // The scores depend on homes and centres only, so they are kept while the budget changes.
  const score = (p.score ??= scorer(p)), never = new Set(p.opt.never), must = (p.opt.must ?? []).filter(c => !never.has(c)).slice(0, k)
  const fixed = new Set(must)
  let chosen: number[] = [...must], best = score(chosen)
  const bound = (p.alone ??= p.centres.map((_, i) => score([i]))) // a centre alone is its best case
  const order = bound.map((_, i) => i).filter(i => !never.has(i)).sort((a, b) => bound[b] - bound[a] || a - b)
  while (chosen.length < k) {
    let pick = -1, gain = -1
    for (const c of order) {
      if (bound[c] <= gain) break
      if (chosen.includes(c) || !areaOk(p, chosen, c)) continue
      const g = score([...chosen, c]) - best
      if (g > gain + 1e-9) { gain = g; pick = c }
    }
    if (pick < 0) break
    chosen = [...chosen, pick]; best = score(chosen)
  }
  const climb = () => {
    for (let round = 0; round < maxRounds; round++) {
      let improved = false
      for (let s = 0; s < chosen.length; s++) {
        if (fixed.has(chosen[s])) continue
        const rest = chosen.filter((_, i) => i !== s), base = score(rest)
        let pick = -1, val = best
        for (const c of order) {
          if (base + bound[c] <= val + 1e-6) break
          if (chosen.includes(c) || !areaOk(p, chosen, c, chosen[s])) continue
          const v = score([...rest, c])
          if (v > val + 1e-6) { val = v; pick = c }
        }
        if (pick >= 0) { chosen = chosen.map((c, i) => (i === s ? pick : c)); best = val; improved = true }
      }
      if (!improved) break
    }
  }
  climb()
  // Swapping one centre at a time can get stuck. Replace two at random, climb again, keep the better plan.
  const r = rng(1)
  for (let t = 0; t < kicks && chosen.length > 1 && order.length > k; t++) {
    const keep = chosen, keepBest = best
    for (let j = 0; j < 2; j++) {
      const s = Math.floor(r() * chosen.length), c = order[Math.floor(r() * order.length)]
      if (!fixed.has(chosen[s]) && !chosen.includes(c) && areaOk(p, chosen, c, chosen[s])) chosen = chosen.map((v, i) => (i === s ? c : v))
    }
    best = score(chosen)
    climb()
    if (best <= keepBest + 1e-6) { chosen = keep; best = keepBest }
  }
  return assign(p, chosen)
}

/** About how many centres does it take to give `goal` places to children beside water? Adds the next best centre each time without swaps, so it is quick, and it can name a few more than the best plan would need but never fewer. */
export function centresFor(p: Problem, goal: number, most: number, areaCap: number): Plan {
  const q = { ...p, opt: { ...p.opt, k: most, areaCap } }, line = solve(q, 0, 0).chosen
  let low = 1, high = line.length
  while (low < high) { const mid = (low + high) >> 1; if (assign(q, line.slice(0, mid)).near >= goal) high = mid; else low = mid + 1 }
  return assign(q, line.slice(0, high))
}

export function rng(seed: number): () => number {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** Baseline: the same number for every union, chosen without looking at water. */
export function evenSpread(p: Problem, seed: number): Plan {
  const r = rng(seed), by = new Map<string, number[]>()
  p.centres.forEach((c, i) => by.set(c.area, [...(by.get(c.area) ?? []), i]))
  const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const lists = shuffle([...by.keys()].sort()).map(a => shuffle([...by.get(a)!]))
  const out: number[] = [], k = Math.min(p.opt.k, p.centres.length)
  for (let i = 0; out.length < k; i++) { const l = lists[i % lists.length]; if (l.length) out.push(l.pop()!) }
  return assign(p, out)
}

/** Baseline: the centres with the most children in walking distance, ignoring water. */
export function busiestFirst(p: Problem): Plan {
  const reach = p.pairs.map(l => l.reduce((t, q) => t + (q.near ? p.cells[q.cell].near : p.cells[q.cell].other), 0))
  return assign(p, reach.map((_, i) => i).sort((a, b) => reach[b] - reach[a] || a - b).slice(0, p.opt.k))
}

/** The numbers we chose ourselves, varied: 3 water weights x 3 longest walks. */
export const VERSIONS = [2, 3, 5].flatMap(waterWeight => [400, 500, 600].map(maxWalk => ({ waterWeight, maxWalk })))
/**
 * How much does the plan depend on those choices? Solve again for every version.
 * Returns, for each centre, in how many of the 9 plans it opens. The app runs one version at a time (src/worker.ts).
 */
export function sensitivity(cells: Cell[], centres: Centre[], opt: Options): number[] {
  const n = new Array(centres.length).fill(0)
  for (const v of VERSIONS) for (const c of solve(buildProblem(cells, centres, { ...opt, ...v })).chosen) n[c]++
  return n
}
