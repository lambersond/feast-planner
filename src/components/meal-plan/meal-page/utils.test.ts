import {
  chosenOf,
  dishAfter,
  edgesWithMore,
  mealDetails,
  scrollToShow,
  withDish,
} from './utils'
import type { MealPageDish } from '@/schemas/types'

const dish = (id: number): MealPageDish => ({
  id,
  recipeId: id,
  date: '2026-11-25',
  slot: 'dinner',
  title: `Dish ${id}`,
})

// A meal's dishes as listed: its main dish, then the rest
const MEAL = [dish(12), dish(11), dish(13)]

describe('components/meal-plan/meal-page/utils', () => {
  it.each([
    [1, false, 'Wed, Nov 25 · 1 dish'],
    [3, false, 'Wed, Nov 25 · 3 dishes'],
    [2, true, 'Wed, Nov 25 · 2 dishes · Just you'],
  ])(
    'says a meal of %i dishes is on its day, %s for the person alone',
    (count, justYou, said) => {
      expect(mealDetails('2026-11-25', count, justYou)).toBe(said)
    },
  )

  it.each([
    ['the one asked for', 13, 13],
    ['the main dish for one that isn’t the meal’s', 99, 12],
    ['the main dish for none', undefined, 12],
  ])('shows %s', (_, id, shown) => {
    expect(chosenOf(MEAL, id).id).toBe(shown)
  })

  it.each([
    ['the next as listed', 12, 11, false],
    ['the next after that', 11, 13, false],
    ['back to the first after the last', 13, 12, true],
  ])('goes on from a dish to %s', (_, id, next, first) => {
    expect(dishAfter(MEAL, id)).toEqual({ dish: dish(next), first })
  })

  it('goes on to nothing from a meal’s only dish', () => {
    expect(dishAfter([dish(12)], 12)).toBeUndefined()
  })

  // A row 300 wide, showing from 100 in, of tabs 600 wide in all
  const ROW = { scrollLeft: 100, clientWidth: 300, scrollWidth: 600 }

  it.each([
    ['leaves one in view where it is', 150, 100, undefined],
    ['brings one past the end in, clear of it', 420, 100, 236],
    ['brings one before the start in, clear of it', 40, 100, 24],
    ['goes no further than the start', 10, 50, 0],
    ['goes no further than the end', 560, 30, 300],
  ])('%s', (_, offsetLeft, offsetWidth, left) => {
    expect(scrollToShow({ offsetLeft, offsetWidth }, ROW)).toBe(left)
  })

  it.each([
    ['the end, at the start', 0, 'end'],
    ['both ends, in the middle', 150, 'both'],
    ['the start, at the end', 300, 'start'],
  ] as const)(
    'fades %s of a row too long for the screen',
    (_, scrollLeft, edges) => {
      expect(edgesWithMore({ ...ROW, scrollLeft })).toBe(edges)
    },
  )

  it('fades no end of a row that fits', () => {
    expect(
      edgesWithMore({ scrollLeft: 0, clientWidth: 300, scrollWidth: 300 }),
    ).toBeUndefined()
  })

  it.each([
    [
      'https://feast.example/meals/2026-11-25/dinner?plan=me&from=week',
      'https://feast.example/meals/2026-11-25/dinner?plan=me&from=week&dish=13',
    ],
    [
      'https://feast.example/meals/2026-11-25/dinner?dish=12',
      'https://feast.example/meals/2026-11-25/dinner?dish=13',
    ],
  ])('names the dish shown in the address %s', (href, shown) => {
    expect(withDish(href, 13)).toBe(shown)
  })
})
