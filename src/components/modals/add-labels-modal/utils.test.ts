import { addSummary, checkAdding } from './utils'

const NONE = { changed: 0, unchanged: 0, full: 0, noRoom: 0, kept: 0 }

describe('components/modals/add-labels-modal/utils', () => {
  describe('addSummary', () => {
    it.each<[string, string[], Partial<typeof NONE>, string[]]>([
      [
        'how many recipes get them',
        ['quick', 'weeknight'],
        { changed: 5 },
        ['Add “quick” and “weeknight” to 5 recipes.'],
      ],
      [
        'how many have them already',
        ['quick', 'weeknight'],
        { changed: 5, unchanged: 2 },
        [
          'Add “quick” and “weeknight” to 5 recipes.',
          '2 recipes already have them.',
        ],
      ],
      [
        'how many have one already',
        ['quick'],
        { changed: 1, unchanged: 1 },
        ['Add “quick” to 1 recipe.', '1 recipe already has it.'],
      ],
      [
        'how many would have too many labels to take them all',
        ['quick', 'weeknight'],
        { changed: 3, full: 1 },
        [
          'Add “quick” and “weeknight” to 3 recipes.',
          '1 recipe would go over 20 labels, so not all will be added to it.',
        ],
      ],
      [
        'how many have no room for any',
        ['quick'],
        { full: 2, noRoom: 2 },
        [
          'No recipes will change.',
          '2 recipes have 20 labels, so nothing will be added to them.',
        ],
      ],
      [
        'those with some room and those with none apart',
        ['quick', 'weeknight'],
        { changed: 2, full: 3, noRoom: 1 },
        [
          'Add “quick” and “weeknight” to 2 recipes.',
          '2 recipes would go over 20 labels, so not all will be added to them.',
          '1 recipe has 20 labels, so nothing will be added to it.',
        ],
      ],
      [
        'how many the person can’t edit',
        ['quick'],
        { changed: 1, kept: 2 },
        [
          'Add “quick” to 1 recipe.',
          '2 recipes are left as they are, as you can’t edit them.',
        ],
      ],
    ])('says %s', (_, add, counts, expected) => {
      expect(addSummary(add, { ...NONE, ...counts })).toEqual(expected)
    })
  })

  describe('checkAdding', () => {
    it('gives the labels as the API takes them, each once', () => {
      expect(checkAdding([1, 2], ['Quick ', 'quick', 'weeknight'])).toEqual({
        change: { recipeIds: [1, 2], add: ['quick', 'weeknight'] },
      })
    })

    it('says what’s wrong, as the API would', () => {
      expect(checkAdding([1], [])).toEqual({
        problem: 'Enter the labels to add',
      })
    })
  })
})
