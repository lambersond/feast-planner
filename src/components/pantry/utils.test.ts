import {
  alwaysAs,
  foundMessage,
  readReceiptLabel,
  receiptRows,
  stillHaveAllLabel,
} from './utils'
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

  it.each([
    [
      1,
      false,
      'Found 1 thing. Tick what you’ll still have after this week’s meals.',
    ],
    [
      14,
      false,
      'Found 14 things. Tick what you’ll still have after this week’s meals.',
    ],
    // Past what one add takes, the review lists that many
    [
      50,
      true,
      'Found 50 things. Tick what you’ll still have after this week’s meals. The receipt had more than 50. Type the rest in.',
    ],
  ])(
    'says what was found on a receipt, %i with more %p, as "%s"',
    (count, more, said) => {
      expect(foundMessage(count, more)).toBe(said)
    },
  )

  it.each([
    [1, 'Read receipt'],
    [2, 'Read receipt from 2 photos'],
  ])('says Read receipt for %i photos as "%s"', (photos, said) => {
    expect(readReceiptLabel(photos)).toBe(said)
  })

  it('lists what was read off a receipt in order, noting what AI wasn’t sure of', () => {
    expect(
      receiptRows([
        { name: 'Whole milk', unsure: false },
        { name: 'Oats', unsure: true },
      ]),
    ).toEqual([
      { id: '0', label: 'Whole milk', note: undefined },
      {
        id: '1',
        label: 'Oats',
        note: 'Not sure what this is. Tick it if it’s right.',
      },
    ])
  })
})
