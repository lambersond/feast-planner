import {
  asTheyWere,
  expiryState,
  keepUses,
  seenToday,
  storedDay,
} from './pantry-items'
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

  // As the server keeps it, so Undo after Used up puts it back as that
  it.each([
    [
      'today, when only meals before today used it',
      '2026-12-01',
      USED,
      '2026-12-26',
    ],
    [
      'tomorrow, when a meal had today used it',
      '2026-12-01',
      [{ title: 'Omelette', day: '2026-12-26' }, ...USED],
      '2026-12-27',
    ],
    [
      'tomorrow still, when a Still have already keeps it seen then',
      '2026-12-27',
      undefined,
      '2026-12-27',
    ],
  ])('marks what’s still here seen from %s', (_, seenOn, usedIn, kept) => {
    const [seen] = seenToday(
      [1],
      '2026-12-26',
    )([stored(1, 'Eggs', { seenOn, usedIn })])

    expect(seen).toEqual({ ...stored(1, 'Eggs'), seenOn: kept })
  })

  it('puts back as they were the things still shown, when a change can’t be saved', () => {
    const before = [stored(1, 'Eggs', { usedIn: USED }), stored(2, 'Rice')]

    const seen = seenToday([1], '2026-12-26')(before)

    expect(seen[1]).toBe(before[1])
    // Rice was taken out meanwhile, so it stays out
    expect(asTheyWere(before)(seen.slice(0, 1))).toEqual(before.slice(0, 1))
  })

  // Today is December 26, 2026
  it.each([
    ['no expiry date', undefined, undefined],
    ['yesterday', '2026-12-25', 'past'],
    ['today', '2026-12-26', 'soon'],
    ['in 3 days', '2026-12-29', 'soon'],
    ['in 4 days', '2026-12-30', undefined],
  ])('says what expiring on %s is near: %p', (_, expiresOn, state) => {
    expect(expiryState(expiresOn, '2026-12-26')).toBe(state)
  })

  it.each([
    ['an earlier day', '2026-12-20', '2026-12-20'],
    ['today', '2026-12-26', '2026-12-26'],
    // As from someone a time zone ahead
    ['tomorrow, as today', '2026-12-27', '2026-12-26'],
    ['no day, as today', undefined, '2026-12-26'],
  ])('takes a day stored on %s', (_, storedOn, day) => {
    expect(storedDay({ storedOn }, '2026-12-26')).toBe(day)
  })
})
