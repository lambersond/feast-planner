import { alwaysAs, stillHaveAllLabel } from './utils'
import type { PantryItem } from '@/schemas/types'

const SALT: PantryItem = {
  id: 1,
  name: 'Salt',
  key: 'salt',
  seenOn: '2026-12-01',
  usedIn: [{ title: 'Shakshuka', day: '2026-12-22' }],
}

describe('components/pantry/utils', () => {
  it.each([
    [1, 'Still have it'],
    [3, 'Still have all 3'],
  ])('says Still have all for %i as "%s"', (count, said) => {
    expect(stillHaveAllLabel(count)).toBe(said)
  })

  it('stops meals flagging what’s always here, and only it', () => {
    const rice = { ...SALT, id: 2, name: 'Rice', key: 'rice' }

    expect(alwaysAs(1, true)([SALT, rice])).toEqual([
      { ...SALT, always: true, usedIn: undefined },
      rice,
    ])
    expect(alwaysAs(1, false)([SALT])).toEqual([{ ...SALT, always: false }])
  })
})
