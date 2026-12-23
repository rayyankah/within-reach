// A made-up class, so anyone can try the register. None of these children exist.
import type { Child } from '../kit'
const NAMES: [string, number, boolean, string][] = [
  ['Isaac', 2, true, 'Grace'], ['Amina', 3, true, 'Yusuf'], ['Daniel', 4, false, 'Ruth'], ['Joy', 3, false, 'Peter'], ['Musa', 2, true, 'Hawa'], ['Lina', 4, true, 'Samuel'],
  ['Brian', 3, false, 'Agnes'], ['Sara', 1, false, 'Paul'], ['Noah', 4, false, 'Esther'], ['Zara', 3, true, 'Ibrahim'], ['Tom', 2, false, 'Mary'], ['Leila', 4, false, 'Omar'],
  ['Eli', 3, true, 'Janet'], ['Ruby', 4, false, 'Moses'], ['Adam', 3, false, 'Fatima'], ['Mercy', 4, true, 'John'], ['Kofi', 2, false, 'Ama'], ['Nadia', 3, false, 'Hassan'], ['Sam', 4, false, 'Rose'], ['Tia', 3, true, 'David'],
]
export const CLASS: Child[] = NAMES.map(([name, age, water, adult], i) => ({ id: i + 1, name, age, water, adult, phone: '' }))
/** Minutes after nine when each child walks in. The three who are missing at half past nine are not listed. */
export const ARRIVE: Record<number, number> = Object.fromEntries(CLASS.filter(c => ![1, 5, 13].includes(c.id)).map((c, i) => [c.id, 1 + ((i * 7) % 17) * 1.5]))
/** What happens when the visitor asks about them: [who, after how many seconds, what]. */
export const REPLY: Record<number, 'none' | 'home' | 'coming'> = { 1: 'none', 5: 'home', 13: 'coming' }
