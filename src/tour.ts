import { flyTo, closePopup, showAll } from './map'
import { showCentre } from './panel'
import { openSheet } from './report-sheet'
import { place } from './places'
import { centres, even, result, state } from './state'
import { $, esc, num, t, toast } from './ui'

/** Five short steps. `examples` adds the made-up reports and says what changed. */
export function startTour(examples: () => Promise<string>) {
  let step = 0
  const end = () => { step = -1; $('#tour').hidden = true }
  const show = async () => {
    if (!result) return
    const now = step, { plan } = result
    const words = [
      () => t('t1', { p: place.name, c: place.country, n: centres().length }),
      () => t('t2', { k: state.k, e: Math.round(even.near), n: Math.round(plan.near) }),
      () => t('t3'), () => t('t4'), () => t('t5'),
    ][now]()
    $('#tour').hidden = false
    $('#tour').innerHTML = `<span class="step">${num(now + 1)} / ${num(5)}</span><p>${words}</p><p class="effect" hidden></p>
      <div class="row"><button class="primary" id="tnext">${t(now === 4 ? 'report' : 'next')}</button><button class="link" id="tend">${t('endTour')}</button></div>`
    $('#tend').onclick = end
    $('#tnext').onclick = () => { if (now === 4) { end(); openSheet() } else { step = now + 1; void show() } }
    $('#tnext').focus({ preventScroll: true })
    if (now === 0) { closePopup(); showAll() }
    if (now === 1) $('#panel').scrollTo({ top: 0, behavior: 'smooth' })
    if (now === 2) {
      const best = plan.chosen[plan.perCentre.reduce((b, c, i, a) => (c.near > a[b].near ? i : b), 0)], c = centres()[best]
      flyTo(c.x, c.y); showCentre(best)
    }
    if (now === 3) {
      closePopup()
      const effect = await examples()
      toast('')
      if (step === 3 && effect) { const e = $('#tour .effect'); e.innerHTML = esc(effect); e.hidden = false }
    }
    if (now === 4) { closePopup(); showAll() }
  }
  void show()
  return end
}
