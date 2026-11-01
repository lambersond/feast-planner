import {
  listView,
  putBack,
  withAdded,
  withItems,
  withMade,
  without,
} from './utils'
import type { LoadedList } from './types'
import type { ShoppingList, ShoppingListItem } from '@/schemas/types'

const NOW = new Date('2026-10-12T09:00:00')

const item = (
  id: number,
  changes: Partial<ShoppingListItem> = {},
): ShoppingListItem => ({
  id,
  name: `Thing ${id}`,
  amount: '',
  recipes: ['Chili'],
  checked: false,
  custom: false,
  uses: { meals: [], dishes: [] },
  ...changes,
})

// A recipe's item that knows which meal and dish need it
const grouped = (id: number, checked = false) =>
  item(id, {
    checked,
    uses: {
      meals: [
        { date: '2026-10-13', slot: 'dinner', amount: '', dishes: ['Chili'] },
      ],
      dishes: [{ recipeId: 1, title: 'Chili', amount: '', meals: 1 }],
    },
  })

const added = (id: number) => item(id, { custom: true, recipes: [] })

const listOf = (meals: number, ...items: ShoppingListItem[]): ShoppingList => ({
  firstDay: '2026-10-12',
  lastDay: '2026-10-14',
  meals,
  items,
})

const ready = (key: string, list?: ShoppingList): LoadedList => ({
  key,
  status: 'ready',
  state: { list, planned: 3, changed: false, scope: 'me' },
})

describe('components/shopping-list/utils', () => {
  describe('what the list shows', () => {
    it.each([
      ['nothing yet', undefined, 'item', { empty: true, aToZ: false }],
      ['nothing planned or added', listOf(0), 'item', { empty: true }],
      [
        'only what was added',
        listOf(0, added(1)),
        'meal',
        { fromRecipes: false, aToZ: true, madeBeforeGrouping: false },
      ],
      [
        'meals whose recipes list nothing',
        listOf(2, added(1)),
        'item',
        { noIngredients: true, aToZ: true },
      ],
      [
        'a list made before it could be grouped',
        listOf(2, item(1)),
        'dish',
        { madeBeforeGrouping: true, aToZ: true },
      ],
      [
        'a list grouped by meal',
        listOf(1, grouped(1)),
        'meal',
        { aToZ: false, madeBeforeGrouping: false },
      ],
      [
        'everything checked off',
        listOf(1, grouped(1, true)),
        'item',
        { gotEverything: true, aToZ: true },
      ],
    ] as const)('for %s', (_, list, grouping, view) => {
      expect(listView(list, grouping, NOW, 'Added by you')).toMatchObject(view)
    })

    it('groups only a list that can be grouped, as chosen', () => {
      const list = listOf(1, grouped(1), added(2))

      expect(
        listView(list, 'dish', NOW, 'Added by you').groups?.map(g => g.title),
      ).toEqual(['Added by you', 'Chili'])
      expect(listView(list, 'item', NOW, 'Added by you').groups).toBeUndefined()
    })
  })

  describe('changes to what shows', () => {
    it('puts an item back where it was, unless it’s back already', () => {
      const items = [item(1), item(3)]

      expect(putBack(item(2), 1)(items).map(({ id }) => id)).toEqual([1, 2, 3])
      // Where it was isn't known, so it goes first
      expect(putBack(item(2), -1)(items).map(({ id }) => id)).toEqual([2, 1, 3])
      expect(putBack(item(1), 1)(items)).toBe(items)
    })

    it('changes the items only of a list that shows', () => {
      const loading: LoadedList = { key: 'me 0', status: 'loading' }
      const noList = ready('me 0')

      expect(withItems(loading, without(1))).toBe(loading)
      expect(withItems(noList, without(1))).toBe(noList)
      expect(withItems(ready('me 0', listOf(1, item(1))), without(1))).toEqual(
        ready('me 0', listOf(1)),
      )
    })

    it('shows a list added to or made only while its plan’s shows', () => {
      const shown = ready('me 0', listOf(1))
      const list = listOf(2, item(1))

      expect(withAdded(shown, 'household 0', list)).toBe(shown)
      expect(withMade(shown, 'household 0', list, 'me')).toBe(shown)
      expect(withAdded(shown, 'me 0', list)).toEqual(ready('me 0', list))
      expect(withMade(shown, 'me 0', list, 'me')).toEqual({
        key: 'me 0',
        status: 'ready',
        state: { list, planned: 2, changed: false, scope: 'me' },
      })
    })
  })
})
