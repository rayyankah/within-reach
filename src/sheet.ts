// The one dialog: used for water notes and for photos.
import { $, t } from './ui'
let opener: HTMLElement | null = null
export const onClose: { run: () => void } = { run: () => {} }

export function openCard(label: string, html: string) {
  const box = $('#sheet'); if (box.hidden) opener = document.activeElement as HTMLElement
  box.hidden = false
  box.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="${label}"><button class="x" aria-label="${t('close')}">×</button>${html}</div>`
  $('#sheet .x').onclick = closeCard
  box.onclick = e => { if (e.target === box) closeCard() }
  box.onkeydown = e => { // keep Tab inside the dialog
    if (e.key === 'Escape') return closeCard()
    if (e.key !== 'Tab') return
    const f = [...document.querySelectorAll<HTMLElement>('#sheet button, #sheet input, #sheet select, #sheet textarea')], edge = e.shiftKey ? f[0] : f[f.length - 1]
    if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus() }
  }
  $('#sheet .x').focus({ preventScroll: true })
}
export const hideCard = () => { $('#sheet').hidden = true }
export function closeCard() { onClose.run(); hideCard(); opener?.focus() }
