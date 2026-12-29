import { pantryBack, pantryHref } from './pantry-page'
import type { PantryFrom } from './types'

const PLAN_MEALS = { href: '/plan', label: 'Plan meals' }
const SHOPPING_LIST = { href: '/shopping-list', label: 'Shopping list' }

describe('utils/pantry-page', () => {
  it.each<[string, PantryFrom | undefined, string]>([
    ['from the shopping list', undefined, '/pantry'],
    ['from Plan meals', 'planner', '/pantry?from=planner'],
  ])('links to the pantry %s', (_, from, href) => {
    expect(pantryHref(from)).toBe(href)
  })

  it.each([
    ['Plan meals', 'planner', PLAN_MEALS],
    ['the shopping list when it names none', undefined, SHOPPING_LIST],
    ['the shopping list when it names the meal plan', 'plan', SHOPPING_LIST],
    ['the shopping list when it names the Week page', 'week', SHOPPING_LIST],
  ])('reads that the pantry goes back to %s', (_, from, back) => {
    expect(pantryBack(from)).toEqual(back)
  })
})
