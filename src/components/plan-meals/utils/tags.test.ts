import { findTags, shownTags } from './tags'

// The most used first, as the planner has them: 14 tags, so two are tucked
// away at first
const BY_USE = [
  'soup',
  'Dinner',
  'tag 10',
  'tag 2',
  'baking',
  'quick',
  'mexican',
  'tag 1',
  'chicken',
  'summer',
  'easy',
  'vegan',
  'zucchini',
  'apple',
]

describe('components/plan-meals/utils/tags', () => {
  describe('shownTags', () => {
    it('shows the most used A to Z, in any case, with numbers in order', () => {
      expect(shownTags(BY_USE, [], { showAll: false })).toEqual([
        'baking',
        'chicken',
        'Dinner',
        'easy',
        'mexican',
        'quick',
        'soup',
        'summer',
        'tag 1',
        'tag 2',
        'tag 10',
        'vegan',
      ])
    })

    it('shows every tag A to Z when asked', () => {
      expect(shownTags(BY_USE, [], { showAll: true })).toEqual([
        'apple',
        'baking',
        'chicken',
        'Dinner',
        'easy',
        'mexican',
        'quick',
        'soup',
        'summer',
        'tag 1',
        'tag 2',
        'tag 10',
        'vegan',
        'zucchini',
      ])
    })

    it('keeps a chosen tag in view, in its place', () => {
      const shown = shownTags(BY_USE, ['zucchini', 'apple'], {
        showAll: false,
      })

      expect(shown.at(0)).toBe('apple')
      expect(shown.at(-1)).toBe('zucchini')
    })

    it('keeps chosen tags in view after the ones found, A to Z', () => {
      expect(
        shownTags(BY_USE, ['vegan', 'tag 2', 'baking'], {
          found: ['tag 2', 'tag 10'],
          showAll: false,
        }),
      ).toEqual(['tag 2', 'tag 10', 'baking', 'vegan'])
    })
  })

  it('finds tags with the words in them A to Z, the ones starting with them first', () => {
    expect(
      findTags(
        ['spicy chicken', 'chicken wings', 'Chicken', 'bbq chicken'],
        'chicken',
      ),
    ).toEqual(['Chicken', 'chicken wings', 'bbq chicken', 'spicy chicken'])
  })
})
