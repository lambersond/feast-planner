import {
  cookedOnDay,
  withMealPlaced,
  withMealsAdded,
  withRecipes,
} from './planned-meals'
import type { PlannedMeal, RecipeSummary } from '@/schemas/types'

const meal = (
  id: number,
  date: string,
  slot: PlannedMeal['slot'] = 'dinner',
  recipeId = 1,
): PlannedMeal => ({ id, recipeId, date, slot })

const recipe = (id: number, title: string): RecipeSummary => ({
  id,
  authorId: 1,
  title,
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  public: false,
  tags: [],
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
})

// Each meal by its id, day and meal of the day
const ids = (meals: PlannedMeal[]) =>
  meals.map(({ id, date, slot }) => `${id} ${date} ${slot}`)

const planned = meal(1, '2026-10-10')
const cooked = { ...planned, cookedOn: '2026-10-12' }

describe('utils/planned-meals', () => {
  describe('cookedOnDay', () => {
    it.each([
      ['marks a meal cooked on the day', planned, '2026-10-12', cooked],
      ['puts a cooked meal back on the plan', cooked, undefined, planned],
    ])('%s', (_, given, cookedOn, expected) => {
      expect(cookedOnDay(given, cookedOn)).toEqual(expected)
    })
  })

  describe('withMealsAdded', () => {
    it('adds only meals not there yet, in the order they’re eaten', () => {
      const shown = [meal(2, '2026-10-11'), meal(5, '2026-10-12', 'lunch')]
      const added = [
        meal(5, '2026-10-12', 'lunch'),
        meal(7, '2026-10-12', 'breakfast'),
        meal(3, '2026-10-11'),
        meal(1, '2026-10-10'),
      ]

      expect(withMealsAdded(shown, added).map(({ id }) => id)).toEqual([
        1, 2, 3, 7, 5,
      ])
    })
  })

  describe('withMealPlaced', () => {
    // Monday's dinner and Wednesday's, Tuesday's lunch between
    const shown = [
      meal(2, '2026-10-12'),
      meal(4, '2026-10-13', 'lunch'),
      meal(3, '2026-10-14'),
    ]

    it.each([
      [
        'moves a meal held to its new place, in the order they’re eaten',
        meal(2, '2026-10-13', 'breakfast'),
        { from: '2026-10-12' },
        ['2 2026-10-13 breakfast', '4 2026-10-13 lunch', '3 2026-10-14 dinner'],
      ],
      [
        'drops a meal moved to a day before those held',
        meal(4, '2026-10-11', 'lunch'),
        { from: '2026-10-12' },
        ['2 2026-10-12 dinner', '3 2026-10-14 dinner'],
      ],
      [
        'drops a meal moved past the last day held',
        meal(2, '2026-10-16', 'lunch'),
        { from: '2026-10-11', to: '2026-10-14' },
        ['4 2026-10-13 lunch', '3 2026-10-14 dinner'],
      ],
      [
        'takes in a meal moved onto the days held',
        meal(9, '2026-10-13', 'dinner'),
        { from: '2026-10-11', to: '2026-10-14' },
        [
          '2 2026-10-12 dinner',
          '4 2026-10-13 lunch',
          '9 2026-10-13 dinner',
          '3 2026-10-14 dinner',
        ],
      ],
    ])('%s', (_, moved, days, expected) => {
      expect(ids(withMealPlaced(shown, moved, days))).toEqual(expected)
    })
  })

  describe('withRecipes', () => {
    it('gives each meal its recipe, dropping ones whose recipe is gone', () => {
      const meals = [
        meal(1, '2026-10-10', 'dinner', 2),
        meal(2, '2026-10-11', 'dinner', 9),
        meal(3, '2026-10-12', 'dinner', 1),
      ]
      const recipes = [recipe(1, 'Tomato Soup'), recipe(2, 'Chili')]

      expect(
        withRecipes(meals, recipes).map(({ id, recipe }) => [id, recipe.title]),
      ).toEqual([
        [1, 'Chili'],
        [3, 'Tomato Soup'],
      ])
    })
  })
})
