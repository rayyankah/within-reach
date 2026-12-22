// Ama, a mother duck. She says one short thing at a time, and she always counts her little ones.
import { $, esc } from './ui'
type Mood = 'calm' | 'worried' | 'glad'
const duck = (x: number, y: number, s: number, cls: string) => `<g class="${cls}" transform="translate(${x} ${y}) scale(${s})"><g class="bob"><path d="M4 30c-6-14 8-20 16-15 5 3 12 3 18-3 5-5 11 0 9 9-2 13-14 19-25 18C12 38 6 36 4 30z" fill="var(--body)"/><path d="M12 25c5-5 14-4 18 1-4 6-14 7-18-1z" fill="var(--wing)"/><circle cx="41" cy="9" r="10.5" fill="var(--body)"/><path class="beak" d="M50 7c6 0 9 2 9 4s-4 4-10 3z" fill="#ff7a45"/><ellipse class="eye" cx="44.500" cy="7" rx="1.900" ry="2.500" fill="#12303a"/></g></g>`
const SVG = `<svg viewBox="0 0 104 62" aria-hidden="true">${duck(40, 8, 1, 'mum')}${duck(24, 34, 0.42, 'kid k1')}${duck(4, 36, 0.38, 'kid k2')}<path class="ripple" d="M2 56c12-5 22 5 34 0s22 5 34 0 20 4 32 0" fill="none" stroke="#2fb7c9" stroke-width="3" stroke-linecap="round"/></svg>`

let timer = 0
export function ama(text: string, mood: Mood = 'calm') {
  const box = $('#ama'); if (!box) return
  if (!box.firstChild) box.innerHTML = `<div class="duck">${SVG}</div><p role="status" aria-live="polite"></p>`
  box.dataset.mood = mood
  const p = box.querySelector('p')!; clearInterval(timer)
  const words = text.split(' '); let i = 0
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { p.textContent = text; return }
  // The full sentence is there from the start for screen readers and layout; the words only fade in.
  p.innerHTML = words.map(w => `<span>${esc(w)} </span>`).join('')
  const spans = p.querySelectorAll('span')
  timer = window.setInterval(() => { spans[i++]?.classList.add('on'); if (i >= spans.length) clearInterval(timer) }, 45)
}
export const amaPicture = SVG
