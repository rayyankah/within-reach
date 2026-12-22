// Three quiet sounds made in the browser. They only play after the visitor has clicked something, and can be turned off.
let ctx: AudioContext | null = null
export let sound = (() => { try { return localStorage.getItem('within-reach/sound') !== 'off' } catch { return true } })()
export function setSound(on: boolean) { sound = on; try { localStorage.setItem('within-reach/sound', on ? 'on' : 'off') } catch { /* private mode */ } }
const NOTES = { tap: [392], door: [392, 523.25], good: [392, 493.88, 587.33], drop: [220] }
export function play(name: keyof typeof NOTES) {
  if (!sound || !navigator.userActivation?.hasBeenActive) return
  try {
    ctx ??= new AudioContext(); const at = ctx.currentTime
    NOTES[name].forEach((f, i) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain(), t = at + i * 0.09
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
      o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + 0.55)
    })
  } catch { /* sound is never needed */ }
}
