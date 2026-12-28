/** @jest-environment node */
import { pantryKey, pantryMatch, sortNew, usedSince, usedToday } from './pantry'
import type { PlanMeal } from './types'
import type { PantryItem } from '@/schemas/types'

// Something in the pantry, as it's stored
const item = (id: number, name: string) => ({ id, name })

// The browser's day, a Thursday
const TODAY = '2026-12-24'

// Something in the pantry, keyed as the service keys it, last seen on
// Sunday
const pantryItem = (
  name: string,
  { seenOn = '2026-12-20', always = false } = {},
): PantryItem => ({
  id: 1,
  name,
  key: pantryKey(name),
  match: pantryMatch(name),
  seenOn,
  always,
})

// A meal on the plan, planned for `date`, and cooked on `cookedOn` once it
// was marked cooked
const meal = (
  title: string,
  date: string,
  cookedOn?: string,
  id = 9,
): PlanMeal => ({
  id,
  title,
  date,
  ...(cookedOn && { cookedOn }),
  ingredients: [
    { quantity: '4', name: 'large eggs' },
    { quantity: '1', name: 'yellow onion, diced' },
  ],
})

describe('server/pantry/pantry', () => {
  describe('pantryKey', () => {
    // The list's key, but a pantry's "Pepper" is black pepper, where the
    // list's "2 peppers, sliced" are bell peppers
    it.each([
      ['Pepper', 'black pepper'],
      ['Peppers', 'pepper'],
      ['Red pepper', 'red pepper'],
      ['Kosher salt', 'kosher salt'],
    ])('keys %s as %s', (name, key) => {
      expect(pantryKey(name)).toBe(key)
    })
  })

  describe('sortNew', () => {
    // As At home pairs things, so a name the pantry has leaves the same
    // thing off the list however it's written. "Pepper" is black pepper,
    // and "grated" goes as the list drops it from "1 cup grated parmesan".
    it.each([
      ['Milk', 'Whole milk'],
      ['Olive oil', 'Extra virgin olive oil'],
      ['Green onions', 'Scallions'],
      ['Butter', 'Unsalted butter'],
      ['Onions', 'Yellow onion'],
      ['Salt', 'Kosher salt'],
      ['Pepper', 'Black pepper'],
      ['Grated parmesan', 'Parmesan'],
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

    // A miss that's safe, as the thing stays on the list, until a pantry
    // item can have other names
    it('doesn’t yet take Salt and pepper to cover Salt', () => {
      expect(sortNew(['Salt'], [item(1, 'Salt and pepper')])).toEqual({
        add: ['Salt'],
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

  describe('usedSince', () => {
    // A meal counts once it's cooked, or once its day has passed without
    // being marked, on its day: the day it was cooked, or else planned for
    it.each([
      [
        'cooked the day before eggs were seen',
        meal('Shakshuka', '2026-12-19', '2026-12-19'),
        undefined,
      ],
      [
        'cooked the day they were seen, perhaps after',
        meal('Shakshuka', '2026-12-20', '2026-12-20'),
        '2026-12-20',
      ],
      [
        'cooked after they were seen',
        meal('Shakshuka', '2026-12-22', '2026-12-22'),
        '2026-12-22',
      ],
      ['cooked today', meal('Shakshuka', TODAY, TODAY), TODAY],
      [
        'cooked on a later day than it was planned for',
        meal('Shakshuka', '2026-12-18', '2026-12-21'),
        '2026-12-21',
      ],
      [
        'cooked today, ahead of the day it’s planned for',
        meal('Shakshuka', '2026-12-27', TODAY),
        TODAY,
      ],
      [
        'planned for a day that’s passed, not marked cooked',
        meal('Shakshuka', '2026-12-23'),
        '2026-12-23',
      ],
      [
        'planned for today, not marked cooked yet',
        meal('Shakshuka', TODAY),
        undefined,
      ],
      ['planned for a day to come', meal('Shakshuka', '2026-12-26'), undefined],
    ])('flags eggs by a meal %s', (_case, had, day) => {
      expect(usedSince([pantryItem('Eggs')], [had], TODAY).get(1)).toEqual(
        day && [{ title: 'Shakshuka', day }],
      )
    })

    it.each([
      ['15 days ago', '2026-12-09', undefined],
      ['14 days ago', '2026-12-10', '2026-12-10'],
    ])(
      'reads meals up to two weeks back, so not one cooked %s',
      (_case, cooked, day) => {
        const eggs = pantryItem('Eggs', { seenOn: '2026-12-01' })

        expect(
          usedSince([eggs], [meal('Shakshuka', cooked, cooked)], TODAY).get(1),
        ).toEqual(day && [{ title: 'Shakshuka', day }])
      },
    )

    // By the key the list would buy it by, as "At home" matches
    it.each(['Onion', 'Onions', 'Eggs'])(
      'takes "1 yellow onion, diced" and "4 large eggs" to use %s',
      name => {
        const had = meal('Shakshuka', '2026-12-22', '2026-12-22')

        expect(usedSince([pantryItem(name)], [had], TODAY).has(1)).toBe(true)
      },
    )

    // As At home pairs them, so the kosher salt one meal used and the salt
    // another did are both the salt the pantry has
    it('takes the meals that used kinds of salt to use the salt', () => {
      const meals: PlanMeal[] = [
        {
          ...meal('Fajitas', '2026-12-22', '2026-12-22', 1),
          ingredients: [{ quantity: '1 tsp', name: 'kosher salt' }],
        },
        {
          ...meal('Pilaf', '2026-12-23', '2026-12-23', 2),
          ingredients: [{ quantity: '1/2 tsp', name: 'salt' }],
        },
      ]

      expect(usedSince([pantryItem('Salt')], meals, TODAY).get(1)).toEqual([
        { title: 'Pilaf', day: '2026-12-23' },
        { title: 'Fajitas', day: '2026-12-22' },
      ])
    })

    // But a meal's bell peppers aren't the pantry's pepper
    it('doesn’t take "2 peppers, sliced" to use Pepper', () => {
      const had: PlanMeal = {
        ...meal('Fajitas', '2026-12-22', '2026-12-22'),
        ingredients: [{ quantity: '2', name: 'peppers, sliced' }],
      }

      expect(usedSince([pantryItem('Pepper')], [had], TODAY)).toEqual(new Map())
    })

    it('doesn’t flag what the meal didn’t use', () => {
      const had = meal('Shakshuka', '2026-12-22', '2026-12-22')

      expect(usedSince([pantryItem('Garlic')], [had], TODAY)).toEqual(new Map())
    })

    it('never flags what’s always here', () => {
      const eggs = pantryItem('Eggs', { always: true })

      expect(
        usedSince(
          [eggs],
          [meal('Shakshuka', '2026-12-22', '2026-12-22')],
          TODAY,
        ),
      ).toEqual(new Map())
    })

    it('gives the latest meals first, each recipe once, up to three', () => {
      const eggs = pantryItem('Eggs', { seenOn: '2026-12-18' })
      const meals = [
        meal('Frittata', '2026-12-19', '2026-12-19', 1),
        meal('Shakshuka', '2026-12-21', '2026-12-21', 2),
        meal('Shakshuka', '2026-12-23', '2026-12-23', 3),
        meal('Egg salad', '2026-12-20', undefined, 4),
        meal('Omelette', '2026-12-22', '2026-12-22', 5),
      ]

      expect(usedSince([eggs], meals, TODAY).get(1)).toEqual([
        { title: 'Shakshuka', day: '2026-12-23' },
        { title: 'Omelette', day: '2026-12-22' },
        { title: 'Egg salad', day: '2026-12-20' },
      ])
    })
  })

  describe('usedToday', () => {
    // Only what a meal had today used is kept seen from tomorrow, so meals
    // planned for today and not marked still flag the rest tomorrow
    it.each([
      ['tomorrow', 'cooked today', {}, meal('Shakshuka', TODAY, TODAY)],
      [
        'today',
        'cooked before today, which flagged them',
        {},
        meal('Shakshuka', '2026-12-22', '2026-12-22'),
      ],
      [
        'today',
        'planned for today, not marked cooked',
        {},
        meal('Shakshuka', TODAY),
      ],
      [
        'today',
        'cooked today, when they’re always here',
        { always: true },
        meal('Shakshuka', TODAY, TODAY),
      ],
      [
        'tomorrow',
        'cooked today, when an earlier Still have keeps them seen tomorrow',
        { seenOn: '2026-12-25' },
        meal('Shakshuka', TODAY, TODAY),
      ],
    ])(
      'has a Still have keep eggs seen from %s after a meal %s',
      (keptFrom, _case, eggs, had) => {
        expect(usedToday([pantryItem('Eggs', eggs)], [had], TODAY).has(1)).toBe(
          keptFrom === 'tomorrow',
        )
      },
    )
  })
})
