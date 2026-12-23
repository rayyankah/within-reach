// A small turning globe for the opening screen. Land shapes: Natural Earth, public domain.
import land from './land.json'

export interface Pin { lat: number; lon: number }
const rad = Math.PI / 180

const MW = 1440, MH = 720, S = 600
/** The flat world, drawn once: 1 where there is land. */
function flat(): Uint8Array {
  const c = document.createElement('canvas'); c.width = MW; c.height = MH
  const g = c.getContext('2d', { willReadFrequently: true })!
  for (const ring of land as number[][]) {
    g.beginPath()
    for (let i = 0; i < ring.length; i += 2) g.lineTo((ring[i] + 180) * 4, (90 - ring[i + 1]) * 4)
    g.fill()
  }
  const px = g.getImageData(0, 0, MW, MH).data
  return Uint8Array.from({ length: MW * MH }, (_, i) => px[i * 4 + 3])
}

/** Draws until the canvas leaves the page. `face(i)` turns the globe towards a pin. */
export function globe(canvas: HTMLCanvasElement, pins: Pin[], buttons: HTMLElement[]) {
  const g = canvas.getContext('2d')!, still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let lon = 60, lat = 12, goal: Pin | null = null, active = -1, last = 0
  const size = () => { const s = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)); if (s && canvas.width !== s) canvas.width = canvas.height = s; return canvas.width }

  const project = (a: number, b: number, r: number): [number, number, number] => {
    const p = b * rad, l = (a - lon) * rad, q = lat * rad, c = Math.sin(q) * Math.sin(p) + Math.cos(q) * Math.cos(p) * Math.cos(l)
    const x = Math.cos(p) * Math.sin(l), y = Math.cos(q) * Math.sin(p) - Math.sin(q) * Math.cos(p) * Math.cos(l)
    return [r + x * r * 0.88, r - y * r * 0.88, c]
  }
  // For every point of the disc: which row of the flat map it shows, and how far east of the centre it is.
  const world = flat(), row = new Int32Array(S * S).fill(-1), east = new Float32Array(S * S), skin = document.createElement('canvas')
  skin.width = skin.height = S
  const sg = skin.getContext('2d')!, img = sg.createImageData(S, S); let tilt = NaN
  for (let i = 0; i < S * S; i++) { img.data[i * 4] = 217; img.data[i * 4 + 1] = 201; img.data[i * 4 + 2] = 160 }
  function wrap() {
    if (!(Math.abs(tilt - lat) < 0.05)) {
      tilt = lat; const cos = Math.cos(lat * rad), sin = Math.sin(lat * rad)
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const x = (2 * i + 1) / S - 1, y = 1 - (2 * j + 1) / S, d = 1 - x * x - y * y; if (d < 0) continue
        const z = Math.sqrt(d)
        row[j * S + i] = Math.min(MH - 1, Math.floor((90 - Math.asin(y * cos + z * sin) / rad) * 4)) * MW
        east[j * S + i] = Math.atan2(x, z * cos - y * sin) / rad
      }
    }
    for (let i = 0; i < S * S; i++) if (row[i] >= 0) { const a = Math.floor((((east[i] + lon + 180) % 360) + 360) % 360 * 4); img.data[i * 4 + 3] = world[row[i] + a] }
    sg.putImageData(img, 0, 0)
  }
  function draw() {
    const w = size(), r = w / 2
    g.clearRect(0, 0, w, w)
    g.beginPath(); g.arc(r, r, r * 0.88, 0, 7); const sea = g.createRadialGradient(r * 0.7, r * 0.6, r * 0.1, r, r, r); sea.addColorStop(0, '#12566a'); sea.addColorStop(1, '#07222c'); g.fillStyle = sea; g.fill()
    wrap(); g.drawImage(skin, r * 0.12, r * 0.12, r * 1.76, r * 1.76)
    const drawn: [number, number][] = [], order = pins.map((_, i) => i).sort((a, b) => +(b === active) - +(a === active)) // two places close together share one door
    order.forEach(i => {
      const p = pins[i], [x, y, c] = project(p.lon, p.lat, r)
      if (c <= 0.12 || drawn.some(q => Math.hypot(q[0] - x, q[1] - y) < r * 0.09)) return
      drawn.push([x, y])
      const s = r * (i === active ? 0.085 : 0.055) // the same open door as on the map
      g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s, y - s * 1.5); g.arc(x, y - s * 1.5, s, Math.PI, 0); g.lineTo(x + s, y); g.closePath()
      const halo = g.createRadialGradient(x, y - s, 0, x, y - s, s * 4); halo.addColorStop(0, 'rgba(255,107,74,.55)'); halo.addColorStop(1, 'rgba(255,107,74,0)')
      g.fillStyle = '#ff6b4a'; g.fill(); g.lineWidth = Math.max(2, s * 0.22); g.strokeStyle = '#fff3d6'; g.stroke(); g.fillStyle = halo; g.beginPath(); g.arc(x, y - s, s * 4, 0, 7); g.fill()
    })
  }
  function frame(now: number) {
    if (!canvas.isConnected) return
    if (now - last < 28) return void requestAnimationFrame(frame)
    const dt = Math.min(60, now - last); last = now
    if (goal) {
      const d = ((goal.lon - lon + 540) % 360) - 180, k = still ? 1 : 1 - Math.exp(-dt / 220)
      lon += d * k; lat += (goal.lat * 0.7 - lat) * k
    } else if (!still) lon += dt * 0.006
    draw(); requestAnimationFrame(frame)
  }
  const face = (i: number) => { active = i; goal = i < 0 ? null : pins[i] }
  const follow = (list: HTMLElement[]) => list.forEach((b, i) => { b.onmouseenter = b.onfocus = () => face(i); b.onmouseleave = b.onblur = () => face(-1) })
  follow(buttons); requestAnimationFrame(frame)
  return (more: Pin[], chips: HTMLElement[]) => { pins = more; follow(chips) } // show search results instead
}
