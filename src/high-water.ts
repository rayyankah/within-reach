// What if the water comes closer? The edge of every mapped lake, river and pond moves outwards by a distance the visitor picks.
// It is a question to ask the plan, not a flood forecast: the app does not know how high the ground is.
import { distances } from './distance'
import { drawnPonds, homePoints, homes, nearMetres, toXY, waterCorners, waterPicture } from './data'

const W = 1000
let ready: Promise<void> | null = null, H = 0, metre = 0, far: Float32Array = new Float32Array(0)
/** Metres from each home to the nearest mapped water. */
export let homeWater: Float32Array = new Float32Array(0)
export const floodPicture = document.createElement('canvas')
const spot: number[] = []

/** Measure the map once, the first time somebody asks. */
export const measure = () => (ready ??= (async () => {
  const [a, b, c] = waterCorners, tl = toXY(...a), tr = toXY(...b), br = toXY(...c), wide = tr.x - tl.x, tall = tr.y - br.y
  metre = wide / W; H = Math.max(1, Math.round(tall / metre)); floodPicture.width = W; floodPicture.height = H
  const img = new Image(); img.src = waterPicture; await img.decode()
  const k = document.createElement('canvas'); k.width = W; k.height = H; const g = k.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, W, H); g.fillStyle = g.strokeStyle = '#00f'
  for (const r of drawnPonds) { g.beginPath(); for (const p of r) { const q = toXY(...p); g.lineTo((q.x - tl.x) / metre, (tl.y - q.y) / metre) } g.closePath(); g.fill(); g.stroke() }
  const px = g.getImageData(0, 0, W, H).data, wet = new Uint8Array(W * H); for (let i = 0; i < wet.length; i++) wet[i] = px[i * 4 + 3] > 60 ? 1 : 0
  far = distances(wet, W, H); for (let i = 0; i < far.length; i++) far[i] *= metre
  homeWater = Float32Array.from(homes, h => { const x = Math.floor((h.x - tl.x) / metre), y = Math.floor((tl.y - h.y) / metre); spot.push(x, y); return x < 0 || y < 0 || x >= W || y >= H ? 1e6 : far[y * W + x] })
})())

/** Draw the wider water, and the homes that stand beside it, for the map to show. */
export function paintFlood(rise: number) {
  const g = floodPicture.getContext('2d')!, img = g.createImageData(W, H), d = img.data
  if (rise > 0) for (let i = 0; i < far.length; i++) if (far[i] > 0 && far[i] <= rise) { d[i * 4] = 84; d[i * 4 + 1] = 200; d[i * 4 + 2] = 224; d[i * 4 + 3] = 135 }
  g.putImageData(img, 0, 0); if (rise <= 0) return
  g.fillStyle = '#ff6b4a'; for (let i = 0; i < homePoints.length; i++) if (homes[i].near || homeWater[i] <= nearMetres + rise) g.fillRect(spot[i * 2] - 1, spot[i * 2 + 1] - 1, 3, 3)
}
