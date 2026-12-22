import { cardMeals, joiner } from './utils'
import type { MealTime } from '@/utils/types'

const DINNER: MealTime = { date: '2026-10-10', slot: 'dinner' }
const LUNCH: MealTime = { date: '2026-10-11', slot: 'lunch' }
const BREAKFAST: MealTime = { date: '2026-10-12', slot: 'breakfast' }
const COMING_UP = [DINNER, LUNCH, BREAKFAST]

describe('components/meal-plan/upcoming-meals/utils', () => {
  describe('joiner', () => {
    it.each([
      { sides: ['Rice'], expected: 'with Rice' },
      { sides: ['Rice', 'Salad'], expected: 'with Rice and Salad' },
      {
        sides: ['Rice', 'Salad', 'Bread'],
        expected: 'with Rice, Salad, and Bread',
      },
    ])('lists $sides.length sides as "$expected"', ({ sides, expected }) => {
      const listed = sides
        .map((side, index) => joiner(index, sides.length) + side)
        .join('')
      expect(`with ${listed}`).toBe(expected)
    })
  })

  describe('cardMeals', () => {
    it.each([
      ['no meal chosen', COMING_UP, undefined, DINNER, [DINNER, LUNCH]],
      [
        'a meal in the middle',
        COMING_UP,
        '2026-10-11 lunch',
        LUNCH,
        [DINNER, LUNCH, BREAKFAST],
      ],
      [
        'the last meal',
        COMING_UP,
        '2026-10-12 breakfast',
        BREAKFAST,
        [LUNCH, BREAKFAST],
      ],
      // Marked cooked, taken off the plan, or over
      [
        'a meal that’s gone',
        COMING_UP,
        '2026-10-11 dinner',
        DINNER,
        [DINNER, LUNCH],
      ],
      ['the only meal', [LUNCH], '2026-10-11 lunch', LUNCH, [LUNCH]],
    ])(
      'shows %s, with the meals either side',
      (_, comingUp, key, shown, around) => {
        expect(cardMeals(comingUp, key)).toEqual({ shown, around })
      },
    )
  })
})
