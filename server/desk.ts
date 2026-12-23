// A letter box between caregivers' phones and their office. It keeps the newest locked count of each centre for half a day.
// The counts are locked on the phone (src/desk.ts), and this server never receives the key.
import { getCache } from '@vercel/functions'

const KEEP = 12 * 3600, ROOM = /^[\w-]{22}$/, SLOT = /^[\w-]{12}$/, BOX = /^[\w-]{40,700}$/
export interface Shelf { get: (k: string) => Promise<unknown>; set: (k: string, v: unknown, o?: { ttl?: number }) => Promise<void> }

export async function desk(b: { room?: unknown; slot?: unknown; box?: unknown; since?: unknown; slots?: unknown }, shelf: Shelf = getCache({ namespace: 'desk' }) as Shelf) {
  const room = String(b.room ?? ''); if (!ROOM.test(room)) throw new Error('Unknown office')
  if (b.box !== undefined) { // a phone leaves its count
    const slot = String(b.slot ?? ''), box = String(b.box); if (!SLOT.test(slot) || !BOX.test(box)) throw new Error('That is not a locked count')
    await shelf.set(`${room}/${slot}`, box, { ttl: KEEP })
    await shelf.set(room, crypto.randomUUID(), { ttl: KEEP }) // last, so an office that sees a new stamp also finds the box
    return { kept: true }
  }
  const stamp = (await shelf.get(room)) as string | null ?? null // the office asks if anything is new
  if (!stamp || stamp === b.since) return { stamp, boxes: {} }
  const slots = (Array.isArray(b.slots) ? b.slots : []).map(String).filter(s => SLOT.test(s)).slice(0, 60)
  const got = await Promise.all(slots.map(async s => [s, await shelf.get(`${room}/${s}`)] as const))
  return { stamp, boxes: Object.fromEntries(got.filter(g => typeof g[1] === 'string')) }
}
