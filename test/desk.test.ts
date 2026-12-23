import { describe, expect, it } from 'vitest'
import { desk, type Shelf } from '../server/desk'
import { isSecret, line, newSecret } from '../src/desk'
import { count, countLink, freshDay, kitLink, readCount, readKit, type Child } from '../src/kit'

const shelf = (): Shelf & { all: Map<string, unknown> } => { const all = new Map<string, unknown>(); return { all, get: async k => all.get(k) ?? null, set: async (k, v) => { all.set(k, v) } } }
const kids: Child[] = [{ id: 1, name: 'Isaac', age: 2, water: true, adult: 'Grace', phone: '+254700000000' }, { id: 2, name: 'Amina', age: 3, water: false, adult: 'Yusuf', phone: '' }]
const day = { ...freshDay('2026-12-24'), marks: { 2: { s: 'here' as const, at: 550 } } }

describe('the line between a phone and the office', () => {
  it('brings a count from the phone to the office, and only when something is new', async () => {
    const s = shelf(), secret = newSecret(), phone = await line(secret), office = await line(secret), c = count('Yard near Salem', kids, day, 575)
    await desk({ room: phone.room, slot: await phone.slot(c.c), box: await phone.lock(c.c, countLink(c)) }, s)
    const slot = await office.slot(c.c), got = await desk({ room: office.room, since: '', slots: [slot] }, s) as any
    expect(readCount((await office.unlock(c.c, got.boxes[slot]))!)).toEqual(c)
    expect(await desk({ room: office.room, since: got.stamp, slots: [slot] }, s)).toEqual({ stamp: got.stamp, boxes: {} })
  })
  it('gives the server nothing it can read, and never a name', async () => {
    const s = shelf(), secret = newSecret(), l = await line(secret), c = count('Yard near Salem', kids, day, 575)
    await desk({ room: l.room, slot: await l.slot(c.c), box: await l.lock(c.c, countLink(c)) }, s)
    const seen = JSON.stringify([...s.all]) + [...s.all.values()].map(v => atob(String(v).replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, ''))).join()
    for (const word of ['Isaac', 'Amina', 'Grace', '254700', 'Salem', secret]) expect(seen).not.toContain(word)
    expect(countLink(c) + atob(countLink(c).slice(5).replace(/-/g, '+').replace(/_/g, '/'))).not.toMatch(/Isaac|Amina|Grace|2547/)
  })
  it('does not open for another office, another centre or a changed box', async () => {
    const a = await line(newSecret()), b = await line(newSecret()), box = await a.lock('One', 'hello')
    expect(await a.unlock('One', box)).toBe('hello'); expect(await b.unlock('One', box)).toBeNull(); expect(await a.unlock('Two', box)).toBeNull()
    expect(await a.unlock('One', (box[0] === 'A' ? 'B' : 'A') + box.slice(1))).toBeNull(); expect(await a.unlock('One', '***')).toBeNull(); expect(a.room).not.toBe(b.room)
  })
  it('refuses anything that is not a locked count', async () => {
    const s = shelf(), l = await line(newSecret()), slot = await l.slot('One'), box = await l.lock('One', 'x'.repeat(40))
    for (const bad of [{ room: 'x' }, { room: l.room, slot: '../..', box }, { room: l.room, slot, box: 'Isaac is missing' }, { room: l.room, slot, box: 'A'.repeat(5000) }]) await expect(desk(bad, s)).rejects.toThrow()
    expect(s.all.size).toBe(0)
  })
  it('puts the key in the code for the phone, and ignores a broken one', () => {
    const k = { id: 'One', place: '?place=mayuge', where: 'Mayuge', lat: 0.4, lon: 33.5, lang: 'sw', key: newSecret() }
    expect(isSecret(k.key)).toBe(true); expect(readKit(kitLink(k))).toEqual(k); expect(readKit(kitLink({ ...k, key: 'short' }))!.key).toBeUndefined()
  })
  it('keeps a made-up class apart from real ones', () => {
    const c = count('One', kids, day, 575); expect(readCount(countLink({ ...c, sample: true }))!.sample).toBe(true); expect(readCount(countLink(c))!.sample).toBeUndefined()
  })
})
