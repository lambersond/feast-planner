/** @jest-environment node */
import { sortNew } from './pantry'

// Something in the pantry, as it's stored
const item = (id: number, name: string) => ({ id, name })

describe('server/pantry/pantry', () => {
  describe('sortNew', () => {
    // The list's own name rules, so a name the pantry has leaves the same
    // thing off the list however it's written
    it.each([
      ['Milk', 'Whole milk'],
      ['Olive oil', 'Extra virgin olive oil'],
      ['Green onions', 'Scallions'],
      ['Butter', 'Unsalted butter'],
      ['Onions', 'Yellow onion'],
    ])('takes %s in the pantry to cover %s', (had, named) => {
      const kept = item(1, had)

      expect(sortNew([named], [kept])).toEqual({ add: [], already: [kept] })
    })

    // Each would leave off something that's needed
    it.each([
      ['Butter', 'Peanut butter'],
      ['Milk', 'Coconut milk'],
      ['Garlic', 'Garlic powder'],
      ['Tomatoes', 'Diced tomatoes'],
      ['Diced tomatoes', 'Tomatoes'],
    ])('doesn’t take %s to cover %s', (had, named) => {
      expect(sortNew([named], [item(1, had)])).toEqual({
        add: [named],
        already: [],
      })
    })

    // Misses that are safe, as the thing stays on the list, until a pantry
    // item can have other names. The list reads a recipe's "1/2 tsp pepper"
    // as black pepper, and drops "grated" from "1 cup grated parmesan"
    it.each([
      ['Pepper', 'Black pepper'],
      ['Grated parmesan', 'Parmesan'],
      ['Salt and pepper', 'Salt'],
    ])('doesn’t yet take %s to cover %s', (had, named) => {
      expect(sortNew([named], [item(1, had)])).toEqual({
        add: [named],
        already: [],
      })
    })

    it('adds each thing once, tidied, however often it’s named', () => {
      expect(sortNew(['rice', 'olive oil', 'Olive Oil'], [])).toEqual({
        add: ['Rice', 'Olive oil'],
        already: [],
      })
      expect(sortNew(['  brown   rice. '], [])).toEqual({
        add: ['Brown rice'],
        already: [],
      })
    })

    it('names something the pantry has once, however often the add names it', () => {
      const milk = item(1, 'Milk')

      expect(sortNew(['Milk', 'Whole milk', 'milk'], [milk])).toEqual({
        add: [],
        already: [milk],
      })
    })

    it('adds nothing for a name with no key, which could leave nothing off', () => {
      expect(sortNew(['Fresh', '...'], [])).toEqual({ add: [], already: [] })
    })
  })
})
