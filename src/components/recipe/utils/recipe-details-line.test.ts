import { detailsOf } from './recipe-details-line'

const recipe = (totalTime: number, tags: string[]) => ({
  prepTime: 0,
  cookTime: 0,
  totalTime,
  tags,
})

describe('components/recipe/utils/recipe-details-line', () => {
  it.each([
    [
      'its time and first three tags',
      recipe(45, ['Dinner', 'Soup', 'Quick', 'Vegan']),
      '45 min · Dinner · Soup · Quick',
    ],
    ['just its tags without a time', recipe(0, ['Dinner']), 'Dinner'],
    ['just its time without tags', recipe(90, []), '1 hr 30 min'],
    ['nothing with neither', recipe(0, []), ''],
  ])('gives %s', (_, timed, line) => {
    expect(detailsOf(timed)).toBe(line)
  })
})
