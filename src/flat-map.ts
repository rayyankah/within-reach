// The same map without 3D graphics. Some browsers switch WebGL off when memory is short, and the plan has to work there too.
// It answers to the few MapLibre calls that this app uses, and draws on an ordinary canvas.
type LngLat = [number, number]
type P = { x: number; y: number }
type Where = LngLat | { lng: number; lat: number }
interface Camera { center?: Where; zoom?: number; offset?: [number, number]; duration?: number }
const TILE = 512, wx = (lon: number) => (lon + 180) / 360, wy = (lat: number) => (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2
const lonOf = (x: number) => x * 360 - 180, latOf = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI
/** Longitudes and latitudes as world positions from 0 to 1, worked out once. */
export const worldOf = (list: LngLat[]) => { const o = new Float64Array(list.length * 2); list.forEach((p, i) => { o[i * 2] = wx(p[0]); o[i * 2 + 1] = wy(p[1]) }); return o }

export class FlatMap {
  paint: (g: CanvasRenderingContext2D, m: FlatMap) => void = () => {}
  private box: HTMLElement; private holder = document.createElement('div'); private canvas = document.createElement('canvas')
  private x = 0.5; private y = 0.5; private z = 10; private frame = 0; private fly = 0
  private hear = new Map<string, ((e: any) => void)[]>(); private pins: { el: HTMLElement; at: LngLat; up: number }[] = []
  private low: number; private high: number

  constructor(o: { container: string; center: LngLat; zoom: number; minZoom: number; maxZoom: number; credit: string }) {
    this.box = document.getElementById(o.container)!; this.box.replaceChildren(); this.box.classList.add('maplibregl-map', 'flat')
    this.x = wx(o.center[0]); this.y = wy(o.center[1]); this.z = o.zoom; this.low = o.minZoom; this.high = o.maxZoom
    this.canvas.tabIndex = 0; this.canvas.setAttribute('role', 'region'); this.canvas.setAttribute('aria-label', 'Map'); this.holder.append(this.canvas); this.box.append(this.holder)
    const tools = document.createElement('div'); tools.className = 'maplibregl-ctrl-top-right'
    tools.innerHTML = '<div class="maplibregl-ctrl maplibregl-ctrl-group"><button type="button" class="maplibregl-ctrl-zoom-in" aria-label="Zoom in"><span class="maplibregl-ctrl-icon"></span></button><button type="button" class="maplibregl-ctrl-zoom-out" aria-label="Zoom out"><span class="maplibregl-ctrl-icon"></span></button></div>'
    const [more, less] = tools.querySelectorAll('button'); more.onclick = () => this.easeTo({ zoom: this.z + 1, duration: 250 }); less.onclick = () => this.easeTo({ zoom: this.z - 1, duration: 250 })
    const foot = document.createElement('div'); foot.className = 'maplibregl-ctrl-bottom-right'
    foot.innerHTML = '<details class="maplibregl-ctrl maplibregl-ctrl-attrib maplibregl-compact"><summary class="maplibregl-ctrl-attrib-button" title="Map data"></summary><div class="maplibregl-ctrl-attrib-inner"></div></details>'
    foot.querySelector('.maplibregl-ctrl-attrib-inner')!.textContent = o.credit; foot.querySelector('details')!.ontoggle = e => { const d = e.target as HTMLDetailsElement; d.classList.toggle('maplibregl-compact-show', d.open) }
    this.box.append(tools, foot); this.wire()
    new ResizeObserver(() => { this.fire('resize'); this.draw() }).observe(this.box)
    setTimeout(() => this.fire('load'), 0)
  }
  getContainer() { return this.box } getCanvas() { return this.canvas } getCanvasContainer() { return this.holder } getZoom() { return this.z }
  on(type: string, a: any, b?: any) { const f = b ?? a; if (b) return this; this.hear.set(type, [...(this.hear.get(type) ?? []), f]); return this }
  private fire(type: string, e: object = {}) { this.hear.get(type)?.forEach(f => f(e)) }
  get scale() { return TILE * 2 ** this.z }
  /** Where a world position (0 to 1) is on the screen. */
  put(x: number, y: number): P { const s = this.scale; return { x: (x - this.x) * s + this.box.clientWidth / 2, y: (y - this.y) * s + this.box.clientHeight / 2 } }
  project(at: Where): P { const [a, b] = Array.isArray(at) ? at : [at.lng, at.lat]; return this.put(wx(a), wy(b)) }
  unproject(p: P): LngLat { const s = this.scale; return [lonOf(this.x + (p.x - this.box.clientWidth / 2) / s), latOf(this.y + (p.y - this.box.clientHeight / 2) / s)] }
  pin(el: HTMLElement, at: LngLat, up = 0) { el.classList.add('flat-pin'); const q = { el, at, up }; this.pins.push(q); this.box.append(el); this.draw(); return () => { el.remove(); this.pins = this.pins.filter(p => p !== q) } }

  draw() { if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.now() }) }
  private now() {
    const w = this.box.clientWidth, h = this.box.clientHeight, d = Math.min(2, devicePixelRatio); if (!w || !h) return
    if (this.canvas.width !== Math.round(w * d) || this.canvas.height !== Math.round(h * d)) { this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); this.canvas.style.width = `${w}px`; this.canvas.style.height = `${h}px` }
    const g = this.canvas.getContext('2d')!; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); this.paint(g, this)
    for (const p of this.pins) { const q = this.project(p.at); p.el.style.transform = `translate(${q.x}px,${q.y - p.up}px) translate(-50%,${p.up ? '-100%' : '-50%'})` }
  }
  private set(x: number, y: number, z: number) { this.x = Math.min(1, Math.max(0, x)); this.y = Math.min(1, Math.max(0, y)); this.z = Math.min(this.high, Math.max(this.low, z)); this.fire('move'); this.fire('zoom'); this.draw() }
  /** Change the zoom and keep the place under the finger where it is. */
  private zoomAt(p: P, z: number) {
    z = Math.min(this.high, Math.max(this.low, z)); const a = this.scale, b = TILE * 2 ** z, dx = p.x - this.box.clientWidth / 2, dy = p.y - this.box.clientHeight / 2
    this.set(this.x + dx / a - dx / b, this.y + dy / a - dy / b, z)
  }
  easeTo(c: Camera) {
    const at = c.center ? (Array.isArray(c.center) ? c.center : [c.center.lng, c.center.lat] as LngLat) : null, z = Math.min(this.high, Math.max(this.low, c.zoom ?? this.z)), s = TILE * 2 ** z
    const tx = at ? wx(at[0]) - (c.offset?.[0] ?? 0) / s : this.x, ty = at ? wy(at[1]) - (c.offset?.[1] ?? 0) / s : this.y, ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : c.duration ?? 900
    cancelAnimationFrame(this.fly); if (!ms) return this.set(tx, ty, z)
    const [fx, fy, fz] = [this.x, this.y, this.z], t0 = performance.now(), end = 2 ** -z, start = 2 ** -fz
    const go = (t: number) => { // position follows the scale, so a long flight does not swing
      const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2, q = fz + (z - fz) * e, k = Math.abs(end - start) < 1e-9 ? e : (2 ** -q - start) / (end - start)
      this.set(fx + (tx - fx) * k, fy + (ty - fy) * k, q); if (p < 1) this.fly = requestAnimationFrame(go)
    }
    this.fly = requestAnimationFrame(go)
  }
  flyTo(c: Camera) { this.easeTo(c) }
  fitBounds(b: { getWest(): number; getEast(): number; getNorth(): number; getSouth(): number }, o: { padding: { top: number; bottom: number; left: number; right: number }; duration?: number }) {
    const { top, bottom, left, right } = o.padding, x0 = wx(b.getWest()), x1 = wx(b.getEast()), y0 = wy(b.getNorth()), y1 = wy(b.getSouth()), w = this.box.clientWidth - left - right, h = this.box.clientHeight - top - bottom
    const z = Math.log2(Math.min(Math.max(40, w) / (x1 - x0), Math.max(40, h) / (y1 - y0)) / TILE)
    this.easeTo({ center: [lonOf((x0 + x1) / 2), latOf((y0 + y1) / 2)], zoom: z, offset: [(left - right) / 2, (top - bottom) / 2], duration: o.duration })
  }
  private wire() {
    const c = this.canvas, down = new Map<number, P>(); let moved = 0, gap = 0
    const at = (e: MouseEvent): P => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
    c.onpointerdown = e => { cancelAnimationFrame(this.fly); if (!down.size) moved = 0; down.set(e.pointerId, at(e)); c.setPointerCapture(e.pointerId); gap = 0 }
    c.onpointermove = e => {
      const p = at(e), was = down.get(e.pointerId); if (!was) return void this.fire('hover', { point: p })
      moved += Math.hypot(p.x - was.x, p.y - was.y); down.set(e.pointerId, p); const s = this.scale
      if (down.size === 1) return this.set(this.x - (p.x - was.x) / s, this.y - (p.y - was.y) / s, this.z)
      const [a, b] = [...down.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (gap) this.zoomAt({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, this.z + Math.log2(d / gap)); gap = d
    }
    const up = (e: PointerEvent) => { const one = down.size === 1; down.delete(e.pointerId); gap = 0; if (one && moved < 6 && e.type === 'pointerup') { const p = at(e), [lng, lat] = this.unproject(p); this.fire('click', { point: p, lngLat: { lng, lat } }) } }
    c.onpointerup = up; c.onpointercancel = up
    c.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(this.fly); this.zoomAt(at(e), this.z - e.deltaY * (e.deltaMode ? 0.05 : 0.0022)) }, { passive: false })
    c.ondblclick = e => this.zoomAt(at(e), this.z + 1)
    c.onkeydown = e => { const s = this.scale, m = ({ ArrowLeft: [-80, 0, 0], ArrowRight: [80, 0, 0], ArrowUp: [0, -80, 0], ArrowDown: [0, 80, 0], '+': [0, 0, 0.5], '=': [0, 0, 0.5], '-': [0, 0, -0.5] } as Record<string, number[]>)[e.key]; if (m) { e.preventDefault(); this.set(this.x + m[0] / s, this.y + m[1] / s, this.z + m[2]) } }
  }
}
