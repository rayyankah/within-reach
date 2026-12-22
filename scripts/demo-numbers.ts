// What a viewer sees in the demo: the 12 made-up reports, and what one single report does.
// Run: node scripts/demo-numbers.ts [place]
import fs from 'node:fs'
import { applyReports, type Report } from '../src/reports.ts'
import { areaLimit, buildProblem, DEFAULTS, solve } from '../src/solver.ts'
const place = process.argv[2] ?? 'sherpur', read = (f: string) => JSON.parse(fs.readFileSync(`public/data/${place}/${f}.json`, 'utf8')), d = read('area')
const cells = d.cells.map((c: number[]) => ({ x: c[0], y: c[1], near: c[2], other: c[3] }))
const centres = d.centres.map((c: any) => ({ id: c.id, x: c.x, y: c.y, area: d.unions[c.u].name }))
const homes = read('homes').map((h: number[]) => ({ x: (h[0] - d.origin[0]) * d.kx, y: (h[1] - d.origin[1]) * d.ky, cell: h[2], near: !!h[3], lon: h[0], lat: h[1] }))
const opt = { ...DEFAULTS, k: 20, areaCap: areaLimit(20, new Set(centres.map((c: any) => c.area)).size) }, reach = DEFAULTS.maxWalk / DEFAULTS.detour
const total = (cs: any[]) => cs.reduce((s, c) => s + c.near, 0)
const run = (reports: Report[]) => {
  const cs = applyReports(cells, homes, reports, d.nearMetres), p = buildProblem(cs, centres, opt), plan = solve(p)
  return { near: total(cs), plan, open: plan.chosen.map(i => centres[i].id) }
}
const base = run([]), diff = (r: ReturnType<typeof run>) => ({ newlyBeside: +(r.near - base.near).toFixed(1), opens: r.open.filter(c => !base.open.includes(c)), waits: base.open.filter(c => !r.open.includes(c)), placesBesideWater: +r.plan.near.toFixed(1) })

// Same steps as examples() in src/app.ts
const open = new Set(base.plan.chosen)
const best = centres.map((c: any, i: number) => ({ c, i })).filter((q: any) => !open.has(q.i))
  .map((q: any) => ({ ...q, homes: homes.filter((h: any) => !h.near && h.cell >= 0 && Math.hypot(h.x - q.c.x, h.y - q.c.y) < reach * 0.7) }))
  .sort((a: any, b: any) => b.homes.length - a.homes.length)[0]
const step = Math.max(1, Math.floor(best.homes.length / 12))
const twelve = best.homes.filter((_: any, i: number) => i % step === 0).slice(0, 12).map((h: any) => ({ x: h.x + 12, y: h.y - 9, fenced: 'no', children: 2 }))

// One unfenced ditch beside a random home that has no mapped water, children not counted by the caller.
const dry = homes.filter((h: any) => !h.near && h.cell >= 0), tries = 300, flips: any[] = []
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
for (let i = 0; i < tries; i++) {
  const h = dry[Math.floor(rnd() * dry.length)], r = diff(run([{ x: h.x, y: h.y, fenced: 'no', children: null }]))
  if (r.opens.length) flips.push({ lat: +h.lat.toFixed(5), lon: +h.lon.toFixed(5), ...r })
}
const out = { base: { besideWater: +base.plan.near.toFixed(1), childrenBeside: Math.round(base.near), opens: base.open }, twelveExamples: { around: best.c.id, reports: twelve.length, ...diff(run(twelve)) }, oneReport: { tries, changedThePlan: flips.length, where: flips } }
fs.writeFileSync(`results/demo${place === 'sherpur' ? '' : '-' + place}.json`, JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1))
