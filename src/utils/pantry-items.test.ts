import { asTheyWere, keepUses, seenToday } from './pantry-items'
import type { PantryItem } from '@/schemas/types'

const USED = [{ title: 'Shakshuka', day: '2026-12-22' }]

const stored = (
  id: number,
  name: string,
  changes: Partial<PantryItem> = {},
): PantryItem => ({
  id,
  name,
  key: name.toLowerCase(),
  seenOn: '2026-12-01',
  ...changes,
})

describe('utils/pantry-items', () => {
  it.each([
    ['the same thing, seen on the same day', stored(1, 'Eggs'), USED],
    ['what Undo put back as it was', stored(9, 'Eggs'), USED],
    [
      'not what was seen since, as when it was added again',
      stored(1, 'Eggs', { seenOn: '2026-12-26' }),
      undefined,
    ],
    ['not anything else', stored(2, 'Rice'), undefined],
  ])('keeps the meals that used %s', (_, answered, usedIn) => {
    const [item] = keepUses([answered], [stored(1, 'Eggs', { usedIn: USED })])

    expect(item.usedIn).toEqual(usedIn)
  })

  it('marks what’s still here seen today, and puts it back as it was if that can’t be saved', () => {
    const before = [stored(1, 'Eggs', { usedIn: USED }), stored(2, 'Rice')]

    const seen = seenToday([1], '2026-12-26')(before)

    // As the server keeps it, so Undo after Used up puts it back as that
    expect(seen).toEqual([
      { ...stored(1, 'Eggs'), seenOn: '2026-12-27' },
      stored(2, 'Rice'),
    ])
    // Rice was taken out meanwhile, so it stays out
    expect(asTheyWere(before)(seen.slice(0, 1))).toEqual(before.slice(0, 1))
  })
})
