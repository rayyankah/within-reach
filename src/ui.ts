import { digits, place, tr, type Key } from './i18n'
import { state } from './state'

export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
export const say = (k: Key, v?: Record<string, string | number>) => tr(k, state.lang, v)
export const t = (k: Key, v?: Record<string, string | number>) => esc(say(k, v))
export const num = (n: number) => digits(Math.round(n), state.lang)
export const named = (id: string) => place(id, state.lang)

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
