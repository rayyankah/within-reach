// Check one photo, from anywhere in the world. Works without choosing a place.
import type { Look, Spot } from '../server/look'
import { ADVICE } from './advice'
import { closeCard, openCard } from './sheet'
import { $, esc, t } from './ui'
import type { Key } from './words'

let turn = 0
/** The app sets this once a map is open, so a spot can become a report. */
export const photoTo: { map: ((s: Spot) => void) | null; task: ((s: Spot[]) => void) | null } = { map: null, task: null }

export function openPhoto(message = '') {
  turn++
  openCard(t('photo'), `<h2>${t('photo')}</h2><p>${t('photoLead')}</p>${message ? `<p class="warn" role="alert">${esc(message)}</p>` : ''}
    <label class="drop" id="drop"><svg viewBox="0 0 48 40" aria-hidden="true"><path d="M17 5l-3 5H6a3 3 0 0 0-3 3v20a3 3 0 0 0 3 3h36a3 3 0 0 0 3-3V13a3 3 0 0 0-3-3h-8l-3-5z"/><circle cx="24" cy="22" r="8"/></svg><b>${t('photoPick')}</b><input type="file" accept="image/*" id="pic"></label>
    <p class="sub">${t('photoPrivacy')}</p>`)
  const go = (f?: File | null) => { if (f) void read(f) }
  $<HTMLInputElement>('#pic').onchange = e => go((e.target as HTMLInputElement).files?.[0])
  const d = $('#drop'); d.ondragover = e => { e.preventDefault(); d.classList.add('over') }; d.ondragleave = () => d.classList.remove('over'); d.ondrop = e => { e.preventDefault(); go(e.dataTransfer?.files[0]) }
}

/** Shrink before sending. Drawing it again also removes the location a phone stores inside a photo. */
async function shrink(f: File, most = 1100): Promise<string> {
  const b = await createImageBitmap(f), k = Math.min(1, most / Math.max(b.width, b.height)), c = document.createElement('canvas')
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); b.close()
  return c.toDataURL('image/jpeg', 0.84)
}
async function read(f: File) {
  const mine = ++turn; let url = ''
  try { url = await shrink(f) } catch { return openPhoto(t('photoBad')) }
  if (mine !== turn) return
  openCard(t('photo'), `<h2>${t('photoBusy')}</h2><div class="pic scan"><img src="${url}" alt=""></div>`)
  try {
    const r = await fetch('/api/look', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image: { data: url.split(',')[1], mime: 'image/jpeg' } }), signal: AbortSignal.timeout(45_000) })
    const j = await r.json().catch(() => ({ error: `Error ${r.status}` })); if (mine !== turn) return
    if (!r.ok) throw new Error(j.error)
    show(url, j)
  } catch (e) { if (mine === turn) openPhoto(navigator.onLine ? (e as Error).message : t('offline')) }
}
export function show(url: string, l: Look) {
  if (!l.usable) return openPhoto(t('photoBad'))
  const boxes = l.spots.map((s, i) => { const [y0, x0, y1, x1] = s.box; return `<button class="spot ${s.barrier === 'yes' ? 'ok' : ''}" data-s="${i}" style="left:${x0 / 10}%;top:${y0 / 10}%;width:${(x1 - x0) / 10}%;height:${(y1 - y0) / 10}%;--d:${i * 0.18}s" aria-label="${esc(s.what)}"><b>${i + 1}</b></button>` }).join('')
  openCard(t('photo'), `<h2>${l.spots.length ? t(l.spots.length === 1 ? 'photoOne' : 'photoFound', { n: l.spots.length }) : t('photoNone')}</h2><div class="pic"><img src="${url}" alt="${esc(l.scene)}">${boxes}</div>
    <ol class="spots">${l.spots.map((s, i) => `<li id="s${i}"><b>${t(s.kind as Key)}</b> <span>${esc(s.what)}</span>${s.barrier === 'yes' ? `<em>${t('photoCovered')}</em>` : `<p>${ADVICE[s.kind]}</p>`}</li>`).join('')}</ol>
    <p class="warn">${t('photoLimit')}</p><div class="row"><button class="primary" id="more">${t('photoMore')}</button>${photoTo.task && l.spots.length ? `<button class="soft" id="totask">${t('photoTask')}</button>` : photoTo.map && l.spots.length ? `<button class="link" id="tomap">${t('photoMap')}</button>` : `<button class="link" id="bye">${t('close')}</button>`}</div>`)
  $('#more').onclick = () => openPhoto(); $('#bye') && ($('#bye').onclick = closeCard)
  if ($('#totask')) $('#totask').onclick = () => photoTo.task!(l.spots)
  if ($('#tomap')) $('#tomap').onclick = () => photoTo.map!(l.spots.find(s => s.barrier !== 'yes') ?? l.spots[0])
  document.querySelectorAll<HTMLElement>('.spot').forEach(b => { b.onclick = () => { const li = $(`#s${b.dataset.s}`); li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); li.classList.add('lit'); setTimeout(() => li.classList.remove('lit'), 1400) } })
}
