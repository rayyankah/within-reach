import { describe, expect, it } from 'vitest'
import { FACTS, keepGood, letterFault } from '../server/write'
describe('what the AI may write', () => {
  it('drops a translation that lost or added a gap, or answers a question nobody asked', () => {
    const from = { a: '{n} children are here', b: 'Good morning' }
    expect(keepGood(from, [{ key: 'a', text: 'Watoto {n} wapo' }, { key: 'b', text: 'Habari' }, { key: 'c', text: 'extra' }])).toEqual({ a: 'Watoto {n} wapo', b: 'Habari' })
    expect(keepGood(from, [{ key: 'a', text: 'Watoto wapo' }, { key: 'b', text: 'Habari {mark}' }])).toEqual({})
    expect(keepGood(from, [{ key: 'a', text: '{n} {n} watoto' }, { key: 'b', text: '  ' }])).toEqual({})
  })
  it('throws away a letter with a digit in any script, or with a gap the app cannot fill', () => {
    const ok = 'We run {centres} centres with {places} places and {attendance} come.', allowed = Object.keys(FACTS)
    expect(letterFault(ok, allowed)).toBeNull(); expect(letterFault(ok + ' That is 9 more.', allowed)).toBe('digit'); expect(letterFault(ok + ' ৯', allowed)).toBe('digit'); expect(letterFault(ok + ' {saved}', allowed)).toBe('mark')
    expect(letterFault('Thank you.', allowed)).toBe('empty')
  })
})
