import { byMainFirst, showsAsMain } from './main-dish'
import type { MealDish } from './types'

describe('utils/main-dish', () => {
  it.each<[string, MealDish[], number[]]>([
    [
      'none marked: the first planned leads',
      [{ id: 7 }, { id: 3 }, { id: 5, main: false }],
      [3, 5, 7],
    ],
    [
      'one marked: it leads, then the rest as planned',
      [{ id: 3 }, { id: 9 }, { id: 5, main: true }],
      [5, 3, 9],
    ],
    [
      'listed out of order: the marked one, then by when planned',
      [{ id: 9 }, { id: 8, main: true }, { id: 2 }, { id: 4 }],
      [8, 2, 4, 9],
    ],
  ])('lists a meal’s dishes with %s', (_, dishes, order) => {
    expect(dishes.toSorted(byMainFirst).map(dish => dish.id)).toEqual(order)
  })

  it.each<[string, MealDish, MealDish[], boolean]>([
    ['the one marked', { id: 5 }, [{ id: 3 }, { id: 5, main: true }], true],
    ['one not marked', { id: 3 }, [{ id: 3 }, { id: 5, main: true }], false],
    ['the first planned, none marked', { id: 3 }, [{ id: 5 }, { id: 3 }], true],
    ['a later one, none marked', { id: 5 }, [{ id: 5 }, { id: 3 }], false],
    ['the only dish', { id: 3, main: true }, [{ id: 3, main: true }], false],
  ])('shows %s as the main dish: %s', (_, dish, meal, main) => {
    expect(showsAsMain(dish, meal)).toBe(main)
  })
})
