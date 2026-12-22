// What to do about each kind of water. Fixed text, checked by a person, so the AI never writes safety advice.
// Based on the World Health Organization's advice: barriers that control access to water, covers, and close supervision.
import type { Spot } from '../server/look'
export const ADVICE: Record<Spot['kind'], string> = {
  pond: 'Fence it, or fence the children’s play space, with a gate a small child cannot open.',
  ditch: 'Fill it in or cover it with something a child cannot lift. If it must stay open, fence it.',
  canal: 'Put a barrier between the home and the bank, with a gate that closes by itself.',
  river: 'Put a barrier between the home and the bank, with a gate that closes by itself.',
  lake: 'Keep the play space away from the edge, behind a barrier.',
  well: 'Cover it with a lid a child cannot lift.',
  pool: 'Fence all four sides, with a gate that closes and locks by itself.',
  bucket: 'Empty it after every use and store it upside down.',
  tank: 'Cover it with a lid a child cannot lift.',
  puddle: 'Drain it, or keep small children out until it dries.',
  other: 'Cover it, empty it or fence it.',
}
