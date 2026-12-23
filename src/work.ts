// What has to be true before a centre opens, and how far each chosen centre has got.
// The list follows how the Anchal centres in Bangladesh are set up (CIPRB): a nearby room, two carers from the village, training, and the families.
import { centres, result, save, state } from './state'

export const CHECKS = [['visit', ['agreed', 'walk', 'room']], ['safe', ['gate', 'water']], ['people', ['two', 'trained']], ['families', ['young', 'invited']]] as const
export type Check = typeof CHECKS[number][1][number]
export interface Task { id: number; text: string; done: boolean }
export interface Work { done: Check[]; tasks: Task[]; lang: string; open: boolean }
const ALL = CHECKS.flatMap(([, l]) => l) as Check[]

export const workOf = (id: string): Work => state.work[id] ?? { done: [], tasks: [], lang: 'en', open: false }
export function change(id: string, f: (w: Work) => void) {
  const w = structuredClone(workOf(id)); f(w)
  if (w.open && !isReady(w)) w.open = false // a new danger closes the centre again until someone has dealt with it
  state.work = { ...state.work, [id]: w }; save(); return w
}
export const isReady = (w: Work) => ALL.every(c => w.done.includes(c)) && w.tasks.every(t => t.done)
export const steps = (w: Work) => ({ done: w.done.length + w.tasks.filter(t => t.done).length, of: ALL.length + w.tasks.length })
export const addTask = (id: string, text: string) => change(id, w => { if (!w.tasks.some(t => t.text === text)) w.tasks.push({ id: Date.now() + w.tasks.length, text, done: false }) })

/** The centres in today's plan that are open, as slots in the plan. Before any is really open, the example uses all of them. */
export function openSlots(): { slots: number[]; example: boolean } {
  const list = centres(), chosen = result?.plan.chosen ?? [], real = chosen.flatMap((i, s) => (state.work[list[i].id]?.open ? [s] : []))
  return real.length ? { slots: real, example: false } : { slots: chosen.map((_, s) => s), example: true }
}
