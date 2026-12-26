import { addedMessage, removedMessage } from './utils'

describe('components/pantry/utils', () => {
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
})
