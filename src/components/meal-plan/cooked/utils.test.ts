import { cookedDay, mealsOfDay, mostCookedLabel } from './utils'
import type { CookedDish } from './types'
import type { MealSlot } from '@/constants'

// Wednesday, Oct 14, 2026
const now = new Date(2026, 9, 14, 12)

let nextId = 1

const dish = (
  recipeId: number,
  title: string,
  slot: MealSlot = 'dinner',
): CookedDish => ({
  id: nextId++,
  recipeId,
  title,
  date: '2026-10-14',
  slot,
  cookedOn: '2026-10-14',
})

describe('components/meal-plan/cooked/utils', () => {
  describe('cookedDay', () => {
    it.each([
      { date: '2026-10-13', expected: 'Yesterday' },
      { date: '2026-10-08', expected: 'Thursday' },
      { date: '2026-10-07', expected: 'Wednesday, Oct 7' },
    ])('calls $date "$expected"', ({ date, expected }) => {
      expect(cookedDay(date, now)).toBe(expected)
    })
  })

  describe('mostCookedLabel', () => {
    it('leaves out recipes cooked once', () => {
      expect(
        mostCookedLabel([dish(1, 'Chili'), dish(2, 'Tacos')]),
      ).toBeUndefined()
    })

    it('lists the three cooked most, ties by name', () => {
      const dishes = [
        ...[1, 2].map(() => dish(1, 'Tacos')),
        ...[1, 2, 3].map(() => dish(2, 'Soup')),
        ...[1, 2].map(() => dish(3, 'Chili')),
        ...[1, 2].map(() => dish(4, 'Pasta')),
      ]
      expect(mostCookedLabel(dishes)).toBe('Soup ×3 · Chili ×2 · Pasta ×2')
    })
  })

  describe('mealsOfDay', () => {
    it('puts the latest meal first, leaving out meals with nothing cooked', () => {
      const meals = mealsOfDay([
        dish(1, 'Eggs', 'breakfast'),
        dish(2, 'Chili'),
        dish(3, 'Cornbread'),
      ])
      expect(
        meals.map(({ slot, dishes }) => [slot, dishes.map(d => d.title)]),
      ).toEqual([
        ['dinner', ['Chili', 'Cornbread']],
        ['breakfast', ['Eggs']],
      ])
    })
  })
})
