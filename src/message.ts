// A message for families in their own language. The AI translates it, a second call translates it back, and a person decides.
import { openCard } from './sheet'
import { $, esc, t, toast } from './ui'
import { say } from './words'

interface Done { words: Record<string, string>; back: Record<string, string>; changed: string[] }
const kept = new Map<string, Done>()
export async function translateTo(language: string, words: Record<string, string>) {
  const key = language + JSON.stringify(words), hit = kept.get(key); if (hit) return hit
  const r = await fetch('/api/write', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ job: 'translate', language, words }), signal: AbortSignal.timeout(55_000) })
  const j = await r.json().catch(() => ({ error: `Error ${r.status}` })); if (!r.ok) throw new Error(j.error)
  if (!j.changed?.length) kept.set(key, j) // a translation with a changed fact is never reused
  return j as Done
}
const LIST = ['Swahili', 'Luganda', 'Vietnamese', 'Bengali', 'Hindi', 'Urdu', 'Sindhi', 'Spanish', 'French', 'Portuguese', 'Indonesian', 'Filipino', 'Arabic', 'Hausa', 'Khmer']
export const languageBox = (id: string, value = '') => `<label class="lang">${t('msgLang')}<input id="${id}" list="langs" maxlength="40" autocomplete="off" value="${esc(value)}" placeholder="${t('msgLangEx')}"></label><datalist id="langs">${LIST.map(l => `<option value="${l}">`).join('')}</datalist>`
export async function copy(text: string) { try { await navigator.clipboard.writeText(text); toast(say('copied')) } catch { toast(say('copyNo')) } }

export function openMessage(title: string, text: string) {
  openCard(title, `<h2>${esc(title)}</h2><label class="typed">${t('msgText')}<textarea id="mtext" rows="6" maxlength="600">${esc(text)}</textarea></label>
    <form id="mform" class="row">${languageBox('mlang')}<button class="primary">${t('msgGo')}</button></form><div id="mout" aria-live="polite"><div class="row"><button class="link" id="mcopy0">${t('msgCopyEn')}</button></div></div><p class="sub">${t('msgPrivacy')}</p>`)
  $('#mcopy0').onclick = () => void copy($<HTMLTextAreaElement>('#mtext').value)
  $('#mform').onsubmit = e => { e.preventDefault(); void go() }
  async function go() {
    const lang = $<HTMLInputElement>('#mlang').value.trim(), body = $<HTMLTextAreaElement>('#mtext').value.trim(), out = $('#mout'); if (!lang || !body) return
    out.innerHTML = `<p class="busy">${t('msgBusy')}</p>`
    try {
      const { words, back, changed = [] } = await translateTo(lang, { m: body }); if (!$('#mout')) return
      if (!words.m) throw new Error(say('msgBad'))
      out.innerHTML = `<p class="letter" dir="auto">${esc(words.m)}</p><p class="sub"><b>${t('msgBack')}</b> ${esc(back.m)}</p>${changed.length ? `<div class="warn stop-it" role="alert"><b>${t('msgChanged')}</b><ul>${changed.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div><div class="row"><button class="primary" id="mretry">${t('msgRetry')}</button><button class="link" id="mcopy">${t('msgAnyway')}</button></div>` : `<p class="warn">${t('msgCheck')}</p><div class="row"><button class="primary" id="mcopy">${t('msgCopy')}</button></div>`}`
      if (changed.length) $('#mretry').onclick = () => void go()
      $('#mcopy').onclick = () => void copy(words.m)
    } catch (e) { if ($('#mout')) $('#mout').innerHTML = `<p class="warn">${esc(navigator.onLine ? (e as Error).message : say('offline'))}</p>` }
  }
}
