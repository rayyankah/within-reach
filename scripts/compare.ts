// Compare the solver with two simple rules on the Sherpur Sadar data. Run: node scripts/compare.ts
import fs from 'node:fs'
import { buildProblem, busiestFirst, DEFAULTS, evenSpread, solve, type Plan } from '../src/solver.ts'
const d = JSON.parse(fs.readFileSync('public/data/sherpur.json', 'utf8'))
const cells = d.cells.map((c: number[]) => ({ x: c[0], y: c[1], near: c[2], other: c[3] }))
const centres = d.centres.map((c: any) => ({ id: c.id, x: c.x, y: c.y, area: d.unions[c.u].name }))
const rows: any[] = []
const row = (k: number, w: number, rule: string, p: Plan, ms?: number) => rows.push({ k, waterWeight: w, rule, places: +p.places.toFixed(1), besideWater: +p.near.toFixed(1), meanWalk: Math.round(p.meanWalk), value: +p.value.toFixed(1), unions: new Set(p.chosen.map(c => centres[c].area)).size, ms })
for (const [k, w, cap] of [[20, 3, Infinity], [20, 3, 3], [10, 3, Infinity], [40, 3, Infinity], [20, 1, Infinity], [20, 2, Infinity], [20, 5, Infinity]] as const) {
  const p = buildProblem(cells, centres, { ...DEFAULTS, k, waterWeight: w, areaCap: cap })
  const t = performance.now(), s = solve(p), ms = Math.round(performance.now() - t)
  row(k, w, cap === 3 ? 'solver, max 3 per union' : 'solver', s, ms)
  if (w !== 3 || cap === 3) continue
  const ev = Array.from({ length: 200 }, (_, i) => evenSpread(p, i + 1)), m = (f: (q: Plan) => number) => ev.reduce((a, q) => a + f(q), 0) / ev.length
  rows.push({ k, waterWeight: w, rule: 'even spread (mean of 200 draws)', places: +m(q => q.places).toFixed(1), besideWater: +m(q => q.near).toFixed(1), meanWalk: Math.round(m(q => q.meanWalk)), value: +m(q => q.value).toFixed(1), unions: 14 })
  row(k, w, 'busiest first', busiestFirst(p))
}
console.table(rows); fs.writeFileSync('results/compare.json', JSON.stringify(rows, null, 1))
