// How much does the planner add over simple rules that anyone could use? Run: node scripts/simple-rules.ts
// Kisumu is the map that the live app built on 23 December 2026, kept in public/data/saved.
import fs from 'node:fs'
import { areaLimit, assign, buildProblem, busiestFirst, DEFAULTS, evenSpread, solve, type Plan, type Problem } from '../src/solver.ts'

/** The strongest simple rule: sort the sites by how many children beside water live within reach, and keep the same limit for each area. */
function waterFirst(p: Problem): Plan {
  const near = p.pairs.map(l => l.reduce((t, q) => t + (q.near ? p.cells[q.cell].near : 0), 0)), used = new Map<string, number>()
  return assign(p, near.map((_, i) => i).sort((a, b) => near[b] - near[a] || a - b).filter(i => { const a = p.centres[i].area, n = used.get(a) ?? 0; if (n >= p.opt.areaCap) return false; used.set(a, n + 1); return true }).slice(0, p.opt.k))
}
const files = [['Kisumu, Kenya', 'saved/kisumu'], ['Sherpur Sadar, Bangladesh', 'sherpur/area'], ['Mayuge, Uganda', 'mayuge/area'], ['Tam Nong, Vietnam', 'tam-nong/area']]
const rows = files.map(([place, f]) => {
  const j = JSON.parse(fs.readFileSync(`public/data/${f}.json`, 'utf8')), d = j.area ?? j, k = 20
  const cells = d.cells.map((c: number[]) => ({ x: c[0], y: c[1], near: c[2], other: c[3] })), centres = d.centres.map((c: any) => ({ id: c.id, x: c.x, y: c.y, area: d.unions[c.u].name }))
  const p = buildProblem(cells, centres, { ...DEFAULTS, k, areaCap: areaLimit(k, new Set(centres.map((c: any) => c.area)).size) })
  const even = Array.from({ length: 200 }, (_, i) => evenSpread(p, i + 1)), mean = (g: (q: Plan) => number) => even.reduce((a, q) => a + g(q), 0) / even.length, r = Math.round, show = (q: Plan) => ({ water: r(q.near), walk: r(q.meanWalk), score: r(q.value) })
  return { place, childrenBesideWater: r(cells.reduce((t: number, c: any) => t + c.near, 0)), even: { water: r(mean(q => q.near)), walk: r(mean(q => q.meanWalk)), score: r(mean(q => q.value)) }, busiest: show(busiestFirst(p)), waterFirst: show(waterFirst(p)), plan: show(solve(p)) }
})
console.table(rows.map(q => ({ place: q.place, beside: q.childrenBesideWater, even: q.even.water, busiest: q.busiest.water, waterFirst: `${q.waterFirst.water} (${q.waterFirst.walk} m)`, plan: `${q.plan.water} (${q.plan.walk} m)`, score: `${q.waterFirst.score} → ${q.plan.score}` })))
fs.writeFileSync('results/simple-rules.json', JSON.stringify(rows, null, 1))
