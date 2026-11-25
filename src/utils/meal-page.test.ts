import { backTo, dishHref, dishIn, mealPageHref } from './meal-page'
import type { MealPageLink } from './types'

const DINNER = { date: '2026-11-25', slot: 'dinner' } as const
const CHILI = { id: 12, recipeId: 4, ...DINNER }

describe('utils/meal-page', () => {
  it.each<[string, MealPageLink | undefined, string]>([
    [
      'the household’s, on its main dish',
      undefined,
      '/meals/2026-11-25/dinner',
    ],
    [
      'the household’s, on a dish, from the Week page',
      { scope: 'household', dish: 12, from: 'week' },
      '/meals/2026-11-25/dinner?dish=12&from=week',
    ],
    [
      'the person’s own, from the meal plan',
      { scope: 'me', from: 'plan' },
      '/meals/2026-11-25/dinner?plan=me&from=plan',
    ],
  ])('links to a meal’s page on %s', (_, link, href) => {
    expect(mealPageHref(DINNER, link)).toBe(href)
  })

  it.each([
    ['its recipe, alone in its meal', 1, '/recipes/4'],
    [
      'its meal’s page on it, in a meal of more',
      3,
      '/meals/2026-11-25/dinner?plan=me&dish=12&from=week',
    ],
  ])('links a dish to %s', (_, count, href) => {
    expect(dishHref(CHILI, count, { scope: 'me', from: 'week' })).toBe(href)
  })

  it.each([
    ['its id', '12', 12],
    ['no dish', undefined, undefined],
    ['what isn’t an id', '12abc', undefined],
    ['what isn’t a dish', '0', undefined],
  ])('reads the dish a meal’s page opens on from %s', (_, dish, id) => {
    expect(dishIn(dish)).toBe(id)
  })

  it.each([
    ['the meal plan', 'plan', 'plan'],
    ['the Week page', 'week', 'week'],
    ['the Week page when it names neither', 'elsewhere', 'week'],
    ['the Week page when it names none', undefined, 'week'],
  ])('reads that a meal’s page goes back to %s', (_, from, page) => {
    expect(backTo(from)).toBe(page)
  })
})
