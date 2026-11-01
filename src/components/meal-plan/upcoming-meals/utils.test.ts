import { joiner } from './utils'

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
})
