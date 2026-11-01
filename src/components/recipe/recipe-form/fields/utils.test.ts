import { addedMessage, sectionStartedBy } from './utils'

const INGREDIENT = { one: 'ingredient', many: 'ingredients' }

describe('components/recipe/recipe-form/fields/utils', () => {
  describe('addedMessage', () => {
    it.each([
      [0, 0, 'No ingredients to add.'],
      [
        0,
        2,
        'No ingredients were added, as a recipe can have up to 3 ingredients.',
      ],
      [1, 0, 'Added 1 ingredient.'],
      [
        2,
        1,
        'Added 2 ingredients. 1 was left out, as a recipe can have up to 3 ingredients.',
      ],
    ])(
      'says what adding %i, leaving out %i, did',
      (added, leftOut, message) => {
        expect(addedMessage(added, leftOut, INGREDIENT, 3)).toBe(message)
      },
    )
  })

  describe('sectionStartedBy', () => {
    const rows: { section?: string }[] = [
      { section: '' },
      { section: 'For the sauce' },
      { section: 'For the sauce' },
      {},
      { section: 'To serve' },
    ]

    it.each([
      [0, undefined],
      [1, 'For the sauce'],
      [2, undefined],
      [3, undefined],
      [4, 'To serve'],
    ])('heads row %i with %s', (index, section) => {
      expect(sectionStartedBy(rows, index)).toBe(section)
    })

    it('heads the first row with its section', () => {
      expect(sectionStartedBy([{ section: 'Prep' }], 0)).toBe('Prep')
    })
  })
})
