import { matchingRecipes, pickMeals, swapMeal, tagsByUse } from './pick-meals'

const recipes = [
  { id: 1, tags: ['dinner', 'soup'] },
  { id: 2, tags: ['dinner'] },
  { id: 3, tags: ['breakfast'] },
  { id: 4, tags: ['soup', 'summer'] },
  { id: 5, tags: [] },
]

const ids = (items: { id: number }[]) => items.map(item => item.id)

describe('utils/pick-meals', () => {
  describe('matchingRecipes', () => {
    it('keeps every recipe when no tags are chosen', () => {
      expect(matchingRecipes(recipes, { tags: [] })).toBe(recipes)
    })

    it('matches recipes with any of the tags', () => {
      expect(
        ids(matchingRecipes(recipes, { tags: ['soup', 'breakfast'] })),
      ).toEqual([1, 3, 4])
    })

    it('matches recipes with all of the tags', () => {
      expect(
        ids(
          matchingRecipes(recipes, { tags: ['dinner', 'soup'], match: 'all' }),
        ),
      ).toEqual([1])
    })

    it('treats recipes without tags as untagged', () => {
      const untagged: { id: number; tags?: string[] }[] = [{ id: 9 }]
      expect(matchingRecipes(untagged, { tags: ['soup'] })).toEqual([])
      expect(
        matchingRecipes(untagged, { tags: [], exclude: ['soup'] }),
      ).toEqual(untagged)
    })

    it('leaves out recipes with any excluded tag', () => {
      expect(
        ids(
          matchingRecipes(recipes, {
            tags: [],
            exclude: ['soup', 'breakfast'],
          }),
        ),
      ).toEqual([2, 5])
    })

    it('excludes after matching the chosen tags', () => {
      expect(
        ids(
          matchingRecipes(recipes, {
            tags: ['dinner', 'summer'],
            exclude: ['soup'],
          }),
        ),
      ).toEqual([2])
    })
  })

  describe('tagsByUse', () => {
    it('puts the most used tags first, then sorts A to Z', () => {
      expect(tagsByUse(recipes)).toEqual([
        'dinner',
        'soup',
        'breakfast',
        'summer',
      ])
    })

    it('counts a tag once per recipe', () => {
      expect(
        tagsByUse([{ tags: ['soup', 'soup'] }, { tags: ['dinner'] }]),
      ).toEqual(['dinner', 'soup'])
    })
  })

  describe('pickMeals', () => {
    it('picks different recipes up to the count', () => {
      const picked = pickMeals(recipes, 3)
      expect(picked).toHaveLength(3)
      expect(new Set(ids(picked)).size).toBe(3)
    })

    it('picks every recipe when asked for more than there are', () => {
      expect(ids(pickMeals(recipes, 10)).toSorted()).toEqual([1, 2, 3, 4, 5])
    })

    it('picks nothing for a count below one', () => {
      expect(pickMeals(recipes, 0)).toEqual([])
      expect(pickMeals(recipes, -2)).toEqual([])
    })
  })

  describe('swapMeal', () => {
    it('swaps in a recipe that is not planned yet', () => {
      const plan = [recipes[0], recipes[1]]
      const swapped = swapMeal(plan, 1, recipes)

      expect(swapped[0]).toBe(recipes[0])
      expect([3, 4, 5]).toContain(swapped[1].id)
      expect(plan).toEqual([recipes[0], recipes[1]])
    })

    it('keeps the plan when nothing else matches', () => {
      const plan = [recipes[0], recipes[1]]
      expect(swapMeal(plan, 0, plan)).toBe(plan)
    })
  })
})
