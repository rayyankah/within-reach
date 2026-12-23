// The live child counts, next to the counts of the three prepared places. Run: node --import ./scripts/ts.mjs scripts/check-children.ts
import fs from 'node:fs'
import { children } from '../server/children.ts'
const P: [string, number, number, number, number][] = [['Agadez', 7.9365, 16.9242, 8.0365, 17.0242], ['Iquitos', -73.2846, -3.7767, -73.2186, -3.7107], ['Kisumu', 34.6992, -0.1579, 34.8092, -0.0479], ['Dhaka', 90.3795, 23.7773, 90.4455, 23.8433], ['on four files', 39.95, -0.05, 40.05, 0.05], ['Beijing', 116.35, 39.85, 116.45, 39.95]]
await Promise.all(P.map(async ([n, w, s, e, t]) => { const t0 = Date.now(); try { const r = await children({ west: w, south: s, east: e, north: t }); console.log(n, 'under five:', r.total, `${r.w}x${r.h}`, Date.now() - t0, 'ms') } catch (x) { console.log(n, 'ERR', String(x).slice(0, 200)) } }))
// Prepared places: the same boxes from both sources, over the area where the prepared map has homes.
for (const k of ['mayuge', 'tam-nong', 'sherpur']) {
  const a = JSON.parse(fs.readFileSync(`public/data/${k}/area.json`, 'utf8')), ours = a.cells.reduce((n: number, c: number[]) => n + c[2] + c[3], 0), at = new Set<string>(), S = 1 / 1200
  const pts = a.cells.map((c: number[]) => [a.origin[0] + c[0] / a.kx, a.origin[1] + c[1] / a.ky] as [number, number]); for (const [x, y] of pts) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) at.add(`${Math.floor(x / S) + i},${Math.floor(y / S) + j}`)
  const xs = pts.map((p: number[]) => p[0]), ys = pts.map((p: number[]) => p[1]), min = (l: number[]) => l.reduce((m, v) => Math.min(m, v), 999), max = (l: number[]) => l.reduce((m, v) => Math.max(m, v), -999); let sum = 0
  const x0 = Math.floor(min(xs) / S) * S, y0 = Math.floor(min(ys) / S) * S, jobs: Promise<void>[] = []
  for (let x = x0; x < max(xs); x += 0.2) for (let y = y0; y < max(ys); y += 0.2) jobs.push(children({ west: x, south: y, east: x + 0.2, north: y + 0.2 }).then(r => { r.kids.forEach((v, i) => { if (v && at.has(`${Math.floor(x / S + (i % r.w) + 0.5)},${Math.floor((y + 0.2) / S - Math.floor(i / r.w) - 0.5)}`)) sum += v }) }))
  await Promise.all(jobs); console.log(k, 'WorldPop 2025, ages 1 to 4:', Math.round(ours), ' live source, under five x 0.8:', Math.round(sum * 0.8))
}
