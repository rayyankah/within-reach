// A small turning globe for the opening screen. Land shapes: Natural Earth, public domain.
import land from './land.json'

export interface Pin { lat: number; lon: number }
const rad = Math.PI / 180

/** Draws until the canvas leaves the page. `face(i)` turns the globe towards a pin. */
export function globe(canvas: HTMLCanvasElement, pins: Pin[], buttons: HTMLElement[]) {
  const g = canvas.getContext('2d')!, still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let lon = 60, lat = 12, goal: Pin | null = null, active = -1, last = 0
  const size = () => { const s = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)); if (s && canvas.width !== s) canvas.width = canvas.height = s; return canvas.width }

  const project = (a: number, b: number, r: number): [number, number, number] => {
    const p = b * rad, l = (a - lon) * rad, q = lat * rad, c = Math.sin(q) * Math.sin(p) + Math.cos(q) * Math.cos(p) * Math.cos(l)
    let x = Math.cos(p) * Math.sin(l), y = Math.cos(q) * Math.sin(p) - Math.sin(q) * Math.cos(p) * Math.cos(l)
    if (c < 0) { const k = 1 / (Math.hypot(x, y) || 1); x *= k; y *= k } // behind the globe: slide along the edge
    return [r + x * r * 0.96, r - y * r * 0.96, c]
  }
  function draw() {
    const w = size(), r = w / 2
    g.clearRect(0, 0, w, w)
    g.beginPath(); g.arc(r, r, r * 0.96, 0, 7); g.fillStyle = '#1d7280'; g.fill()
    g.fillStyle = '#f1f5ec'
    for (const ring of land as number[][]) {
      let seen = false
      g.beginPath()
      for (let i = 0; i < ring.length; i += 2) { const [x, y, c] = project(ring[i], ring[i + 1], r); if (c > 0) seen = true; i ? g.lineTo(x, y) : g.moveTo(x, y) }
      if (seen) g.fill()
    }
    pins.forEach((p, i) => {
      const [x, y, c] = project(p.lon, p.lat, r)
      if (c <= 0.05) return
      const s = r * (i === active ? 0.085 : 0.055) // the same open door as on the map
      g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s, y - s * 1.5); g.arc(x, y - s * 1.5, s, Math.PI, 0); g.lineTo(x + s, y); g.closePath()
      g.fillStyle = '#c8371f'; g.fill(); g.lineWidth = Math.max(2, s * 0.22); g.strokeStyle = '#fff'; g.stroke()
    })
  }
  function frame(now: number) {
    if (!canvas.isConnected) return
    const dt = Math.min(60, now - last); last = now
    if (goal) {
      const d = ((goal.lon - lon + 540) % 360) - 180, k = still ? 1 : 1 - Math.exp(-dt / 220)
      lon += d * k; lat += (goal.lat * 0.7 - lat) * k
    } else if (!still) lon += dt * 0.006
    draw(); requestAnimationFrame(frame)
  }
  const face = (i: number) => { active = i; goal = i < 0 ? null : pins[i] }
  buttons.forEach((b, i) => { b.onmouseenter = b.onfocus = () => face(i); b.onmouseleave = b.onblur = () => face(-1) })
  requestAnimationFrame(frame)
}
