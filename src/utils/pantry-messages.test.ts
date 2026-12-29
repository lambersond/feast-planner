import {
  addedMessage,
  datesLine,
  expiredPhrase,
  removedMessage,
  usesPhrase,
} from './pantry-messages'

describe('utils/pantry-messages', () => {
  it.each<[string[], string[], string]>([
    [['Rice'], [], 'Added rice to your pantry.'],
    [
      ['Rice', 'Olive oil', 'Cumin'],
      [],
      'Added rice, olive oil and cumin to your pantry.',
    ],
    // Past a few, how many
    [
      ['Rice', 'Olive oil', 'Cumin', 'Oats'],
      [],
      'Added 4 things to your pantry.',
    ],
    [
      ['Rice', 'Cumin'],
      ['Olive oil'],
      'Added rice and cumin to your pantry. Olive oil was already there.',
    ],
    [
      ['Rice', 'Olive oil', 'Cumin', 'Oats'],
      ['Milk'],
      'Added 4 things to your pantry. Milk was already there.',
    ],
    [[], ['Milk', 'Eggs'], 'Milk and eggs were already there.'],
    // Names with capitals after the first keep them all
    [
      ['BBQ sauce'],
      ['BBQ rub'],
      'Added BBQ sauce to your pantry. BBQ rub was already there.',
    ],
    [['Olive Oil'], [], 'Added Olive Oil to your pantry.'],
  ])(
    'says adding %j, with %j there already, as "%s"',
    (added, already, said) => {
      expect(addedMessage(added, already)).toBe(said)
    },
  )

  it.each([
    ['Rice', 'Took rice out of your pantry.'],
    ['BBQ sauce', 'Took BBQ sauce out of your pantry.'],
    ['Greek Yogurt', 'Took Greek Yogurt out of your pantry.'],
  ])('says taking out %p as "%s"', (name, said) => {
    expect(removedMessage(name)).toBe(said)
  })

  // Today is Saturday, December 26, 2026
  it.each([
    [[{ title: 'Shakshuka', day: '2026-12-22' }], 'Shakshuka on Tue'],
    [
      [
        { title: 'Omelette', day: '2026-12-23' },
        { title: 'Shakshuka', day: '2026-12-22' },
      ],
      'Omelette on Wed and Shakshuka on Tue',
    ],
    // Today's, by its day, as the rest are
    [[{ title: 'Pilaf', day: '2026-12-26' }], 'Pilaf on Sat'],
    // A week back or more, with its date, as two Saturdays could be meant
    [[{ title: 'Pilaf', day: '2026-12-19' }], 'Pilaf on Sat, Dec 19'],
  ])('says the meals %j used it as "%s"', (uses, said) => {
    expect(usesPhrase(uses, '2026-12-26')).toBe(said)
  })

  // Today is Saturday, December 26, 2026. An expiry date's words are
  // expiryPhrase's, which the shopping list says too
  it.each([
    [{ storedOn: '2026-12-26' }, 'Stored today'],
    // As from someone a time zone ahead (storedDay)
    [{ storedOn: '2026-12-27' }, 'Stored today'],
    [{ storedOn: '2026-12-25' }, 'Stored yesterday'],
    [{ storedOn: '2026-12-20' }, 'Stored on Dec 20'],
    [{ storedOn: '2025-12-20' }, 'Stored on Dec 20, 2025'],
    [{ storedOn: '2026-12-20', expiresOn: '2026-12-26' }, 'Expires today'],
    [{ storedOn: '2026-12-20', expiresOn: '2026-12-27' }, 'Expires tomorrow'],
    [{ storedOn: '2026-12-20', expiresOn: '2026-12-28' }, 'Expires on Monday'],
    [{ storedOn: '2026-12-20', expiresOn: '2026-12-30' }, 'Expires on Dec 30'],
    // Near enough to need no year, though it's in another
    [{ storedOn: '2026-12-20', expiresOn: '2027-01-03' }, 'Expires on Jan 3'],
    [
      { storedOn: '2026-12-20', expiresOn: '2028-01-03' },
      'Expires on Jan 3, 2028',
    ],
    [{ storedOn: '2026-12-20', expiresOn: '2026-12-25' }, 'Expired yesterday'],
    [{ storedOn: '2026-12-20', expiresOn: '2026-12-24' }, 'Expired on Dec 24'],
    [
      { storedOn: '2025-12-20', expiresOn: '2025-12-24' },
      'Expired on Dec 24, 2025',
    ],
    // From a copy saved before dates came
    [{}, ''],
  ])('says the dates of %j as "%s"', (item, said) => {
    expect(datesLine(item, '2026-12-26')).toBe(said)
  })

  // Today is Saturday, December 26, 2026. In the middle of a sentence, as
  // "Spinach expired yesterday"
  it.each([
    ['2026-12-25', 'expired yesterday'],
    ['2026-12-24', 'expired on Dec 24'],
    ['2025-12-24', 'expired on Dec 24, 2025'],
  ])('says something that expired on %s %p', (day, said) => {
    expect(expiredPhrase(day, '2026-12-26')).toBe(said)
  })
})
