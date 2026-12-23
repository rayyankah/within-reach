// Several thousand random maps through the planner: the rules must hold every time, and small ones are compared with trying every choice.
// Run: node --import ./scripts/ts.mjs scripts/random-cases.ts [part] [parts]
import { assign, buildProblem, DEFAULTS, rng, solve } from '../src/solver.ts'
const part = +(process.argv[2] ?? 0), parts = +(process.argv[3] ?? 1), N = 4000
function* subsets(n: number, k: number, from = 0): Generator<number[]> { if (!k) { yield []; return } for (let i = from; i <= n - k; i++) for (const s of subsets(n, k - 1, i + 1)) yield [i, ...s] }
let done = 0, broken = 0, worst = 1, total = 0, exact = 0; const why = new Set<string>()
for (let s = 1 + part; s <= N; s += parts) {
  const r = rng(s), n = 3 + Math.floor(r() * 7), k = 1 + Math.floor(r() * Math.min(n, 4)), size = 300 + r() * 3000
  const cells = Array.from({ length: 1 + Math.floor(r() * 60) }, () => ({ x: r() * size, y: r() * size, near: r() < 0.3 ? r() * 12 : 0, other: r() * 12 })), centres = Array.from({ length: n }, (_, i) => ({ id: 'c' + i, x: r() * size, y: r() * size, area: 'u' + (i % 3) }))
  const p = buildProblem(cells, centres, { ...DEFAULTS, k }), plan = solve(p), bad = (w: string) => { broken++; why.add(w) }
  if (plan.chosen.length > k || new Set(plan.chosen).size !== plan.chosen.length) bad('choice')
  if (plan.perCentre.some(c => c.places > 25 + 1e-6 || c.meanWalk > 500 + 1e-6 || c.near > c.places + 1e-6)) bad('centre')
  if (plan.places > cells.reduce((t, c) => t + c.near + c.other, 0) + 1e-6 || plan.near > cells.reduce((t, c) => t + c.near, 0) + 1e-6) bad('total')
  if (JSON.stringify(solve(p).chosen) !== JSON.stringify(plan.chosen)) bad('repeat')
  let best = 0; for (const sub of subsets(n, Math.min(k, n))) best = Math.max(best, assign(p, sub).value)
  const q = best ? plan.value / best : 1; worst = Math.min(worst, q); total += q; if (q > 1 - 1e-9) exact++; done++
}
console.log(JSON.stringify({ part, done, broken, why: [...why], worst: +worst.toFixed(4), mean: +(total / done).toFixed(5), exact }))
