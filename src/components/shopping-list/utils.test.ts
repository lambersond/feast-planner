import {
  leftOffText,
  listText,
  listView,
  putBack,
  toPutAway,
  withAdded,
  withItems,
  withLastPantry,
  withMade,
  without,
} from './utils'
import type {
  AtHomeRow,
  ListItem,
  ListPart,
  LoadedLists,
  ShownLists,
} from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  PantryState,
  ShoppingList,
  ShoppingListItem,
} from '@/schemas/types'
import type { MealTime } from '@/utils/types'

const NOW = new Date('2026-10-12T09:00:00')

const item = (
  id: number,
  { name = `Thing ${id}`, ...changes }: Partial<ShoppingListItem> = {},
): ShoppingListItem => ({
  id,
  // The same for the same name, as the server's is
  key: name.toLowerCase(),
  name,
  amount: '',
  recipes: ['Chili'],
  checked: false,
  custom: false,
  uses: { meals: [], dishes: [] },
  ...changes,
})

const DINNER: MealTime = { date: '2026-10-13', slot: 'dinner' }

// A recipe's item that knows which meal and dish need it
const grouped = (
  id: number,
  checked = false,
  name = `Thing ${id}`,
  { date, slot } = DINNER,
  dish = 'Chili',
) =>
  item(id, {
    name,
    checked,
    uses: {
      meals: [{ date, slot, amount: '', dishes: [dish] }],
      dishes: [{ recipeId: dish.length, title: dish, amount: '', meals: 1 }],
    },
  })

const added = (id: number, name = `Thing ${id}`, checked = false) =>
  item(id, { name, checked, custom: true, recipes: [] })

const listOf = (meals: number, ...items: ShoppingListItem[]): ShoppingList => ({
  firstDay: '2026-10-12',
  lastDay: '2026-10-14',
  meals,
  items,
})

const partOf = (
  scope: PlanScopeName,
  own: boolean,
  list?: ShoppingList,
): ListPart => ({
  scope,
  own,
  state: { list, planned: list?.meals ?? 0, changed: false },
})
// The person's list out of a household, and the two lists in one
const theirs = (list?: ShoppingList) => partOf('me', false, list)
const shared = (list?: ShoppingList) => partOf('household', false, list)
const own = (list?: ShoppingList) => partOf('me', true, list)

// The onions on both lists, the household's 2 and the person's own 1
const onions = (id: number, amount: string, checked = false) =>
  item(id, { name: id > 20 ? 'onions' : 'Onions', amount, checked })

// Each line as "Onions · 2 · just you"
const rows = (items: ListItem[]) =>
  items.map(({ name, amount, own }) =>
    [name, amount, own ? 'just you' : ''].filter(Boolean).join(' · '),
  )

const ready = (key: string, lists: ShownLists): LoadedLists => ({
  key,
  status: 'ready',
  lists,
})

// What the pantry has of the lines given, a row each, as the rows of what's
// at home are made, each line of its list out of a household
const atHome = (...lines: ShoppingListItem[]): AtHomeRow[] =>
  lines.map(line => ({
    key: line.key,
    name: line.name,
    lines: [{ ...line, scope: 'me', own: false }],
    pantryIds: [line.id],
  }))

describe('components/shopping-list/utils', () => {
  describe('what the list shows', () => {
    it.each([
      ['nothing yet', [theirs()], 'item', { empty: true, aToZ: false }],
      [
        'nothing planned or added',
        [theirs(listOf(0))],
        'item',
        { empty: true },
      ],
      [
        'only what was added',
        [theirs(listOf(0, added(1)))],
        'meal',
        { fromRecipes: false, aToZ: true, madeBeforeGrouping: false },
      ],
      [
        'meals whose recipes list nothing',
        [theirs(listOf(2, added(1)))],
        'item',
        { noIngredients: true, aToZ: true },
      ],
      [
        'a list made before it could be grouped',
        [theirs(listOf(2, item(1)))],
        'dish',
        { madeBeforeGrouping: true, aToZ: true },
      ],
      [
        'one of two lists made before it could be grouped',
        [shared(listOf(1, grouped(1))), own(listOf(1, item(21)))],
        'meal',
        { madeBeforeGrouping: true, aToZ: true, groups: undefined },
      ],
      [
        'a list grouped by meal',
        [theirs(listOf(1, grouped(1)))],
        'meal',
        { aToZ: false, madeBeforeGrouping: false },
      ],
      [
        'everything checked off',
        [theirs(listOf(1, grouped(1, true)))],
        'item',
        { gotEverything: true, aToZ: true },
      ],
      [
        'the household’s with nothing on it, and their own',
        [shared(listOf(0)), own(listOf(0, added(21)))],
        'item',
        { empty: false, aToZ: true, total: 1 },
      ],
    ] as const)('for %s', (_, parts, grouping, view) => {
      expect(listView([...parts], grouping, NOW)).toMatchObject(view)
    })

    it('groups what people added in the order it was added, what’s waiting to be added after', () => {
      const waiting = (id: number, name: string) => ({
        ...added(id, name),
        waiting: true,
        adding: true,
      })
      const parts = [
        theirs(
          listOf(
            1,
            grouped(1),
            waiting(-21, 'Bread'),
            added(3, 'Foil'),
            waiting(-22, 'Jam'),
            added(2, 'Milk'),
          ),
        ),
      ]

      expect(
        listView(parts, 'dish', NOW).groups?.[0].rows.map(
          ({ item }) => item.name,
        ),
      ).toEqual(['Milk', 'Foil', 'Bread', 'Jam'])
    })

    it('groups only a list that can be grouped, as chosen', () => {
      const parts = [theirs(listOf(1, grouped(1), added(2)))]

      expect(listView(parts, 'dish', NOW).groups?.map(g => g.title)).toEqual([
        'Added by you',
        'Chili',
      ])
      expect(listView(parts, 'item', NOW).groups).toBeUndefined()
    })
  })

  describe('the household’s list and the person’s own, as one', () => {
    it('shows the same thing on both as two lines, A to Z, the household’s first', () => {
      // However the lists come, the household's line goes first
      const view = listView(
        [
          own(listOf(1, onions(21, '1'), added(22, 'Apples'))),
          shared(listOf(1, onions(1, '2'), item(2, { name: 'Garlic' }))),
        ],
        'item',
        NOW,
      )

      expect(rows(view.toBuy)).toEqual([
        'Apples · just you',
        'Garlic',
        'Onions · 2',
        'onions · 1 · just you',
      ])
      expect(view.toBuy.map(({ scope }) => scope)).toEqual([
        'me',
        'household',
        'household',
        'me',
      ])
    })

    it('puts the person’s own line right after the household’s, however each is written', () => {
      const view = listView(
        [
          own(
            listOf(
              1,
              item(21, { name: 'Onion', key: 'onion', amount: '1' }),
              // Nothing of the household's is the same, so it goes by name
              added(22, 'Apples'),
            ),
          ),
          shared(
            listOf(
              1,
              item(1, { name: 'Onions', key: 'onion', amount: '2' }),
              item(2, { name: 'Onion powder', key: 'onion powder' }),
            ),
          ),
        ],
        'item',
        NOW,
      )

      // By name, "Onion" would go above "Onion powder", away from "Onions"
      expect(rows(view.toBuy)).toEqual([
        'Apples · just you',
        'Onion powder',
        'Onions · 2',
        'Onion · 1 · just you',
      ])
    })

    it('checks off each list’s line on its own, counting both lists', () => {
      const view = listView(
        [
          shared(listOf(1, onions(1, '2', true), item(2, { name: 'Garlic' }))),
          own(listOf(1, onions(21, '1'), added(22, 'Apples', true))),
        ],
        'item',
        NOW,
      )

      expect(rows(view.toBuy)).toEqual(['Garlic', 'onions · 1 · just you'])
      expect(rows(view.done)).toEqual(['Apples · just you', 'Onions · 2'])
      expect(view.total).toBe(4)
      expect(view.gotEverything).toBe(false)
    })

    it('groups by meal, each plan’s meals their own, in time order', () => {
      const lunch: MealTime = { date: '2026-10-13', slot: 'lunch' }
      const breakfast: MealTime = { date: '2026-10-13', slot: 'breakfast' }
      const view = listView(
        [
          // However the lists come, the household's goes first
          own(
            listOf(
              2,
              grouped(21, false, 'Onions'),
              grouped(22, false, 'Bread', lunch),
              added(23, 'Milk'),
            ),
          ),
          shared(
            listOf(
              2,
              grouped(1, false, 'Onions'),
              grouped(2, false, 'Eggs', breakfast),
              added(3, 'Foil'),
            ),
          ),
        ],
        'meal',
        NOW,
      )

      expect(
        view.groups?.map(({ title, rows }) => [
          title,
          ...rows.map(({ item }) => item.name),
        ]),
      ).toEqual([
        // What people added comes first, the household's list's first
        ['Added by hand', 'Foil'],
        ['Added by you · Just you', 'Milk'],
        ['Breakfast tomorrow', 'Eggs'],
        ['Lunch tomorrow · Just you', 'Bread'],
        ['Dinner tomorrow', 'Onions'],
        ['Dinner tomorrow · Just you', 'Onions'],
      ])
      expect(new Set(view.groups?.map(({ key }) => key)).size).toBe(6)
    })

    it('groups by dish, a dish on both plans twice, its own tagged', () => {
      const view = listView(
        [
          own(
            listOf(
              2,
              grouped(21, false, 'Onions'),
              grouped(22, false, 'Rice', undefined, 'Biryani'),
            ),
          ),
          shared(listOf(1, grouped(1, false, 'Onions'), added(2, 'Foil'))),
        ],
        'dish',
        NOW,
      )

      expect(view.groups?.map(({ title }) => title)).toEqual([
        'Added by hand',
        'Biryani · Just you',
        'Chili',
        'Chili · Just you',
      ])
    })

    it('copies the list as it’s shown, its own lines saying so', () => {
      const parts = [
        shared(listOf(1, { ...grouped(1, false, 'Onions'), amount: '2' })),
        own(listOf(1, { ...grouped(21, false, 'Onions'), amount: '1' })),
      ]

      expect(listText(listView(parts, 'item', NOW))).toBe(
        'Onions, 2\nOnions, 1 (just you)',
      )
      expect(listText(listView(parts, 'meal', NOW))).toBe(
        'Dinner tomorrow\nOnions\n\nDinner tomorrow · Just you\nOnions (just you)',
      )
    })
  })

  describe('what the pantry has, at home', () => {
    const breakfast: MealTime = { date: '2026-10-13', slot: 'breakfast' }
    const eggs = grouped(1, false, 'Eggs', breakfast)
    const rice = grouped(2, false, 'Rice')
    const parts = [theirs(listOf(2, eggs, rice, added(3, 'Foil')))]

    it('leaves it out of what’s to buy, what’s counted and what’s copied', () => {
      const view = listView(parts, 'item', NOW, atHome(eggs))

      expect(rows(view.toBuy)).toEqual(['Foil', 'Rice'])
      expect(view.atHome.map(({ name }) => name)).toEqual(['Eggs'])
      expect(view.total).toBe(2)
      expect(listText(view)).toBe('Foil\nRice')
    })

    it('leaves it out of the groups, and a meal of only what’s at home with it', () => {
      const view = listView(parts, 'meal', NOW, atHome(eggs))

      expect(
        view.groups?.map(({ title, rows }) => [
          title,
          ...rows.map(({ item }) => item.name),
        ]),
      ).toEqual([
        ['Added by you', 'Foil'],
        ['Dinner tomorrow', 'Rice'],
      ])
      expect(listText(view)).toBe('Added by you\nFoil\n\nDinner tomorrow\nRice')
    })

    it.each([
      [
        'all at home',
        [rice],
        {
          empty: false,
          noIngredients: false,
          total: 0,
          gotEverything: false,
          allAtHome: true,
        },
      ],
      [
        'all at home or checked off',
        [rice, grouped(3, true)],
        { total: 1, gotEverything: true, allAtHome: false },
      ],
    ])('says what a list %s is', (_, items, view) => {
      expect(
        listView([theirs(listOf(1, ...items))], 'item', NOW, atHome(rice)),
      ).toMatchObject(view)
    })

    it.each([
      [1, '1 thing is left off because it’s in your pantry.'],
      [4, '4 things are left off because they’re in your pantry.'],
    ])('says %i left off', (count, said) => {
      expect(leftOffText(count)).toBe(said)
    })

    it('keeps the pantry shown when catching up couldn’t load it, or it changed meanwhile', () => {
      const me = { list: listOf(1, rice), planned: 1, changed: false }
      const pantry: PantryState = {
        items: [{ id: 9, name: 'Rice', key: 'rice', seenOn: '2026-10-01' }],
        scope: 'me',
      }
      const failed: ShownLists = { me, pantryFailed: true }
      const loaded: ShownLists = { me, pantry: { ...pantry, items: [] } }

      expect(withLastPantry(failed, ready('0', { me, pantry }))).toEqual({
        me,
        pantry,
      })
      // There's none shown to keep
      expect(withLastPantry(failed, ready('0', failed))).toBe(failed)
      expect(withLastPantry(failed, { key: '0', status: 'loading' })).toBe(
        failed,
      )
      // One that loaded shows as it is now, unless it was changed here
      // while it loaded
      expect(withLastPantry(loaded, ready('0', { me, pantry }))).toBe(loaded)
      expect(withLastPantry(loaded, ready('0', { me, pantry }), true)).toEqual({
        me,
        pantry,
      })
    })
  })

  describe('what to put in the pantry after a shop', () => {
    const ticked = (id: number, name: string) =>
      item(id, { name, checked: true })
    // Onions ticked on both lists, and Fresh, which has no key
    const shopped = [
      shared(
        listOf(
          1,
          ticked(1, 'Rice'),
          onions(2, '2', true),
          item(3, { name: 'Eggs' }),
          added(4, 'Foil', true),
          item(5, { name: 'Fresh', key: '', checked: true }),
        ),
      ),
      own(listOf(1, onions(21, '1', true), ticked(22, 'Basil'))),
    ]
    const unticked = [theirs(listOf(1, item(1, { name: 'Rice' })))]
    // Kinds of salt, which pair with the pantry by the match the server
    // gives them
    const salts = [
      theirs(
        listOf(
          1,
          item(1, { name: 'Kosher salt', match: 'salt', checked: true }),
          item(2, { name: 'Salt', match: 'salt', checked: true }),
        ),
      ),
    ]

    it.each<[string, ListPart[], string[], string[], string[]]>([
      [
        'what’s ticked, once a key, as the household’s list names it, A to Z',
        shopped,
        [],
        [],
        ['Basil', 'Foil', 'Onions', 'Rice'],
      ],
      [
        'what’s ticked but for what the pantry has',
        shopped,
        ['rice', 'onions'],
        [],
        ['Basil', 'Foil'],
      ],
      [
        'what’s ticked but for what was offered',
        shopped,
        [],
        ['basil', 'foil'],
        ['Onions', 'Rice'],
      ],
      ['what’s ticked once a match', salts, [], [], ['Kosher salt']],
      [
        'what’s ticked but for what the pantry pairs it with by match',
        salts,
        ['salt'],
        [],
        [],
      ],
      [
        'nothing named “Pepper” on its own, as a recipe’s bell pepper is, which the pantry would keep as black pepper',
        [theirs(listOf(1, ticked(1, 'Pepper'), ticked(2, 'Black pepper')))],
        [],
        [],
        ['Black pepper'],
      ],
      ['nothing, with nothing ticked', unticked, [], [], []],
      [
        'nothing named at more length than the pantry keeps',
        [theirs(listOf(1, ticked(1, 'Chicken thighs'.padEnd(81, 'x'))))],
        [],
        [],
        [],
      ],
    ])('lists %s', (_, parts, pantryMatches, offered, names) => {
      expect(
        toPutAway(parts, new Set(pantryMatches), new Set(offered)).map(
          ({ name }) => name,
        ),
      ).toEqual(names)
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

    it('changes the items only of the plan’s list, when it shows', () => {
      const loading: LoadedLists = { key: '0', status: 'loading' }
      const noList = ready('0', { me: { planned: 0, changed: false } })
      const both = ready('0', {
        household: { list: listOf(1, item(1)), planned: 1, changed: false },
        me: { list: listOf(1, item(21)), planned: 1, changed: false },
      })

      expect(withItems(loading, 'me', without(1))).toBe(loading)
      expect(withItems(noList, 'me', without(1))).toBe(noList)
      expect(withItems(both, 'me', without(1))).toEqual(both)
      expect(withItems(both, 'household', without(1))).toEqual(
        ready('0', {
          household: { list: listOf(1), planned: 1, changed: false },
          me: { list: listOf(1, item(21)), planned: 1, changed: false },
        }),
      )
    })

    it('shows a list added to or made only while the lists shown are still the ones loaded', () => {
      const household = { list: listOf(1), planned: 3, changed: true }
      const shown = ready('0', {
        household,
        me: { planned: 0, changed: false },
      })
      const list = listOf(0, added(21))

      expect(withAdded(shown, '1', 'me', list)).toBe(shown)
      expect(withMade(shown, '1', 'me', list)).toBe(shown)
      expect(withAdded(shown, '0', 'me', list)).toEqual(
        ready('0', { household, me: { list, planned: 0, changed: false } }),
      )
      // An add leaves what's said of the plan, as the list isn't made again
      expect(withAdded(shown, '0', 'household', listOf(0, added(2)))).toEqual(
        ready('0', {
          household: { ...household, list: listOf(0, added(2)) },
          me: { planned: 0, changed: false },
        }),
      )
      expect(withMade(shown, '0', 'household', listOf(4))).toEqual(
        ready('0', {
          household: { list: listOf(4), planned: 4, changed: false },
          me: { planned: 0, changed: false },
        }),
      )
    })

    it('shows the list an add returns for a plan whose list couldn’t be loaded', () => {
      const shown = ready('0', {
        me: { planned: 0, changed: false },
        failed: 'household',
      })
      const list = listOf(0, added(1))

      expect(withAdded(shown, '0', 'household', list)).toEqual(
        ready('0', {
          household: { list, planned: 0, changed: false },
          me: { planned: 0, changed: false },
        }),
      )
    })
  })
})
