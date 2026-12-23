import { say, type Key } from './words'

export { say }
export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
export const t = (k: Key, v?: Record<string, string | number>) => esc(say(k, v))
export const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
export const num = (n: number) => Math.round(n).toLocaleString('en-US')

/** Count a number up or down to its new value. */
export function count(el: HTMLElement, to: number, ms = 500) {
  const from = Number(el.dataset.v ?? 0), t0 = performance.now(); el.dataset.v = String(to)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) { el.textContent = num(to); return }
  const go = (now: number) => { if (el.dataset.v !== String(to)) return; const p = Math.min(1, (now - t0) / ms); el.textContent = num(from + (to - from) * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(go) }
  requestAnimationFrame(go)
}

let fade = 0
export function toast(text: string, stay = false) {
  clearTimeout(fade)
  if (text) $('#toast p').textContent = text
  $('#toast').classList.toggle('on', !!text)
  $('#toast .row').hidden = !stay
  if (text && !stay) fade = window.setTimeout(() => $('#toast').classList.remove('on'), 12000)
}
export function download(name: string, text: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
