import {
  hadLatelyNote,
  matchingRecipes,
  pickMeals,
  swapMeal,
  tagCounts,
  tagsByUse,
  varietyWeight,
} from './pick-meals'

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

    it('puts tags used as often A to Z as lists show them, numbers in order', () => {
      expect(tagsByUse([{ tags: ['week 10', 'Week 9', 'week 2'] }])).toEqual([
        'week 2',
        'Week 9',
        'week 10',
      ])
    })
  })

  describe('tagCounts', () => {
    it('counts the recipes with each tag, the most used first', () => {
      expect(tagCounts(recipes)).toEqual([
        { tag: 'dinner', count: 2 },
        { tag: 'soup', count: 2 },
        { tag: 'breakfast', count: 1 },
        { tag: 'summer', count: 1 },
      ])
    })

    it('counts a tag once per recipe, and nothing for no recipes', () => {
      expect(tagCounts([{ tags: ['soup', 'soup'] }, {}])).toEqual([
        { tag: 'soup', count: 1 },
      ])
      expect(tagCounts([])).toEqual([])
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

  describe('varietyWeight', () => {
    it.each([
      [undefined, 1],
      [0, 0.02],
      [3, 0.02],
      [7, 1 / 16],
      [14, 1 / 4],
      [28, 1],
      [90, 1],
    ])('weighs a recipe last had %p days ago as %p', (days, weight) => {
      expect(varietyWeight(days)).toBeCloseTo(weight)
    })
  })

  describe('hadLatelyNote', () => {
    it.each([
      [-1, 'You had it today'],
      [0, 'You had it today'],
      [1, 'You had it yesterday'],
      [6, 'You had it 6 days ago'],
      [7, 'You had it last week'],
      [13, 'You had it last week'],
      [14, 'You had it 2 weeks ago'],
      [27, 'You had it 3 weeks ago'],
      [28, undefined],
    ])('says a recipe had %p days ago is %p', (days, note) => {
      expect(hadLatelyNote(days)).toBe(note)
    })
  })

  describe('with recipes had lately', () => {
    // Had three days ago
    const lately = new Set([1, 2])
    const weigh = (recipe: { id: number }) =>
      lately.has(recipe.id) ? varietyWeight(3) : 1

    afterEach(() => {
      jest.restoreAllMocks()
    })

    it('picks ones not had lately first', () => {
      // The same draw for each, so their weight alone decides
      jest.spyOn(Math, 'random').mockReturnValue(0.5)

      expect(ids(pickMeals(recipes, 3, weigh)).toSorted()).toEqual([3, 4, 5])
    })

    it('still picks them when there’s nothing else to pick', () => {
      expect(ids(pickMeals(recipes, 5, weigh)).toSorted()).toEqual([
        1, 2, 3, 4, 5,
      ])
    })

    it('makes them rare, though still possible', () => {
      const picks = Array.from(
        { length: 2000 },
        () => pickMeals([recipes[0], recipes[2]], 1, weigh)[0].id,
      )
      const repeats = picks.filter(id => id === 1).length

      // About 2 in 100
      expect(repeats).toBeGreaterThan(0)
      expect(repeats).toBeLessThan(120)
    })

    it('picks evenly without weights', () => {
      const picks = Array.from(
        { length: 2000 },
        () => pickMeals(recipes, 1)[0].id,
      )

      for (const { id } of recipes) {
        const share = picks.filter(picked => picked === id).length / 2000
        expect(share).toBeGreaterThan(0.12)
        expect(share).toBeLessThan(0.28)
      }
    })

    it('swaps in one not had lately', () => {
      jest.spyOn(Math, 'random').mockReturnValue(0.5)
      const plan = [recipes[2], recipes[3]]

      const swapped = swapMeal(plan, 1, recipes, weigh)

      expect(swapped[1].id).toBe(5)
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
