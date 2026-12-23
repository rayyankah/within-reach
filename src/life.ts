// The moving layer above the map: children's lights walking to open doors, and rings when something changes.
// One light is one childcare place in the plan. Where in a cell a child lives is not known, so a home there is picked.
import { cells, homes, toLngLat, type LngLat } from './data'
import { map } from './map'
import { rng, type Plan } from './solver'
import { cellsNow, centres } from './state'
import { $ } from './ui'

interface Dot { from: LngLat; to: LngLat | null; leave: number; walk: number; near: boolean; seed: number; lostFrom?: number; lostUntil?: number } // lost: not arrived, and nobody knows yet where the child is
export interface Scene { dots: Dot[]; doors: { at: LngLat; n: number; arrive: number[] }[]; each: number; without: number; served: number }
const MOST = 700 // unserved lights drawn at once
const inCell = new Map<number, { near: number[]; far: number[] }>()
homes.forEach((h, i) => { if (h.cell < 0) return; const c = inCell.get(h.cell) ?? { near: [], far: [] }; (h.near ? c.near : c.far).push(i); inCell.set(h.cell, c) })

/** Turn a plan into lights. A null plan is a morning with no open doors. */
export function scene(plan: Plan | null): Scene {
  const r = rng(7), list = centres(), dots: Dot[] = [], doors = (plan?.chosen ?? []).map(i => ({ at: toLngLat(list[i].x, list[i].y), n: 0, arrive: [] as number[] }))
  const home = (cell: number, near: boolean): LngLat => {
    const c = inCell.get(cell), pool = (near ? c?.near : c?.far)?.length ? (near ? c!.near : c!.far) : [...(c?.near ?? []), ...(c?.far ?? [])]
    if (!pool.length) return toLngLat(cells[cell].x + (r() - 0.5) * 60, cells[cell].y + (r() - 0.5) * 60)
    const h = homes[pool[Math.floor(r() * pool.length)]]; return toLngLat(h.x, h.y)
  }
  const served = new Map<number, number>(); let carry = 0
  for (const f of plan?.flows ?? []) {
    if (f.near) served.set(f.cell, (served.get(f.cell) ?? 0) + f.n)
    carry += f.n; const n = Math.floor(carry + 1e-9); carry -= n // parts of a child add up across cells
    for (let i = 0; i < n; i++) {
      const leave = 0.03 + r() * 0.2, walk = 0.08 + r() * 0.1
      dots.push({ from: home(f.cell, f.near), to: doors[f.slot].at, leave, walk, near: f.near, seed: r() }); doors[f.slot].n++; doors[f.slot].arrive.push(leave + walk)
    }
  }
  const left = cellsNow.map((c, i) => Math.max(0, c.near - (served.get(i) ?? 0))), without = left.reduce((a, b) => a + b, 0), each = Math.max(1, Math.ceil(without / MOST))
  let c2 = 0
  left.forEach((n, i) => { c2 += n / each; while (c2 >= 1) { c2--; dots.push({ from: home(i, true), to: null, leave: 0, walk: 0, near: true, seed: r() }) } })
  return { dots, doors, each, without, served: plan?.near ?? 0 }
}

const canvas = document.createElement('canvas'); canvas.id = 'life'
const g = canvas.getContext('2d')!
const glow = (rgb: string) => { const c = document.createElement('canvas'); c.width = c.height = 48; const q = c.getContext('2d')!, f = q.createRadialGradient(24, 24, 0, 24, 24, 24); f.addColorStop(0, '#fff'); f.addColorStop(0.16, `rgba(${rgb},1)`); f.addColorStop(0.42, `rgba(${rgb},.32)`); f.addColorStop(1, `rgba(${rgb},0)`); q.fillStyle = f; q.fillRect(0, 0, 48, 48); return c }
const gold = glow('255,196,92'), red = glow('255,86,66'), blue = glow('84,214,230')
const sprites = { gold, red, blue }

let now: Scene | null = null, time = 0, running = false, onTime: ((t: number) => void) | null = null
let rings: { at: LngLat; born: number; tone: keyof typeof sprites }[] = []
let frame = 0, last = 0, rest = 0
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const LENGTH = 16_000 // one morning in sixteen seconds

function fit() {
  const el = map.getContainer(), d = Math.min(1.5, devicePixelRatio), w = Math.round(el.clientWidth * d), h = Math.round(el.clientHeight * d)
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, el.clientWidth, el.clientHeight)
  return [el.clientWidth, el.clientHeight]
}
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)

function draw(ts: number) {
  frame = 0
  const dt = Math.min(80, ts - last); last = ts
  const [w, h] = fit()
  if (now && running) { time = Math.min(1, time + dt / LENGTH); if (time >= 1) running = false; onTime?.(time) }
  g.globalCompositeOperation = 'lighter'
  if (now) {
    const zoom = map.getZoom(), size = Math.max(9, Math.min(30, 9 + (zoom - 10) * 4.5))
    for (const d of now.dots) {
      let at = d.from, s = size, tone = d.near ? gold : blue
      if (d.lostFrom !== undefined && time >= d.lostFrom && time < d.lostUntil!) { tone = red; s *= still ? 1.5 : 1.5 + 0.5 * Math.sin(ts / 200 + d.seed * 6.3) }
      else if (d.lostFrom !== undefined && !d.to) { tone = blue; s *= 0.7 } // at home with an adult
      else if (d.to) {
        const p = Math.min(1, Math.max(0, (time - d.leave) / d.walk)); if (p >= 1) continue
        const e = ease(p); at = [d.from[0] + (d.to[0] - d.from[0]) * e, d.from[1] + (d.to[1] - d.from[1]) * e]
        if (p === 0) s *= 0.75
      } else { tone = red; s *= still ? 1 : 0.85 + 0.35 * Math.sin(ts / 420 + d.seed * 6.3) }
      const q = map.project(at); if (q.x < -30 || q.y < -30 || q.x > w + 30 || q.y > h + 30) continue
      g.drawImage(tone, q.x - s / 2, q.y - s / 2, s, s)
    }
    for (const d of now.doors) {
      const inside = d.arrive.reduce((n, a) => n + (a <= time ? 1 : 0), 0); if (!inside) continue
      const q = map.project(d.at), s = (26 + inside * 1.8) * Math.min(1.8, Math.max(0.8, (zoom - 8) / 3)); g.globalAlpha = 0.75; g.drawImage(gold, q.x - s / 2, q.y - s / 2 - 6, s, s); g.globalAlpha = 1
    }
  }
  rings = rings.filter(r => ts - r.born < 1500)
  for (const r of rings) { const a = (ts - r.born) / 1500, q = map.project(r.at); if (a < 0) continue; g.globalAlpha = 1 - a; g.lineWidth = 3; g.strokeStyle = r.tone === 'gold' ? '#ffc45c' : r.tone === 'red' ? '#ff6b4a' : '#54d6e6'; g.beginPath(); g.arc(q.x, q.y, 8 + a * 62, 0, 7); g.stroke(); g.globalAlpha = 1 }
  g.globalCompositeOperation = 'source-over'
  if (running || rings.length) wake()
  else if (now && !still && !document.hidden && now.dots.some(d => !d.to)) rest = window.setTimeout(wake, 60) // slow pulse, so a weak laptop can breathe
}
export const wake = () => { clearTimeout(rest); if (!frame) frame = requestAnimationFrame(draw) }

export function startLife() {
  map.getCanvasContainer().after(canvas)
  map.on('move', wake); map.on('resize', wake); document.addEventListener('visibilitychange', wake)
}
export const ring = (x: number, y: number, tone: keyof typeof sprites = 'gold', wait = 0) => { rings.push({ at: toLngLat(x, y), born: performance.now() + wait, tone }); wake() }
export function setScene(s: Scene | null) { now = s; running = false; wake() }
export function setTime(t: number) { time = t; wake() }
export function run(on: boolean, tick?: (t: number) => void) { if (tick) onTime = tick; if (on && time >= 1) time = 0; running = on; last = performance.now(); wake() }
export const isRunning = () => running
/** How many children in the plan have reached their door by this time of the morning. */
export const arrived = (s: Scene, t: number, nearOnly = true) => s.dots.reduce((n, d) => n + (d.to && (!nearOnly || d.near) && d.leave + d.walk <= t ? 1 : 0), 0)
export const lifeReady = () => !!$('#life')
