// How long each part of a new plan takes. node scripts/speed.ts
import fs from 'node:fs'
import { buildProblem, DEFAULTS, evenSpread, solve, VERSIONS } from '../src/solver.ts'
const d = JSON.parse(fs.readFileSync('public/data/sherpur/area.json', 'utf8')), cells = d.cells.map((c: number[]) => ({ x: c[0], y: c[1], near: c[2], other: c[3] })), centres = d.centres.map((c: any) => ({ id: c.id, x: c.x, y: c.y, area: String(c.u) }))
const time = (n: string, f: () => unknown) => { const t = performance.now(); f(); console.log(n, Math.round(performance.now() - t), 'ms') }
let p: any; time('build', () => { p = buildProblem(cells, centres, { ...DEFAULTS, areaCap: 3 }) })
time('first solve', () => solve(p)); p.opt.k = 21; time('solve after moving the slider', () => solve(p))
time('200 even spreads', () => { for (let i = 0; i < 200; i++) evenSpread(p, i + 1) })
for (const v of VERSIONS) time('version ' + JSON.stringify(v), () => solve(buildProblem(cells, centres, { ...DEFAULTS, areaCap: 3, ...v })))
