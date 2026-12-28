/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import * as shoppingListService from './shopping-list-service'
import prismaClient from '@/lib/prisma'
import type { PlanScope } from '../household/types'
import type { PrismaClient } from '@prisma/client'

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const USER = 7
const HOUSEHOLD = 40
// The person's own plan, and their household's
const ME: PlanScope = { name: 'me', userId: USER }
const HOME: PlanScope = {
  name: 'household',
  userId: USER,
  householdId: HOUSEHOLD,
}
// The planned meals and list on each, as Prisma finds them
// eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
const MINE = { userId: USER, householdId: null }
const OURS = { householdId: HOUSEHOLD }
// eslint-disable-next-line unicorn/no-null -- what Prisma finds when there's no list
const NO_LIST = null
// eslint-disable-next-line unicorn/no-null -- how Prisma finds meals not cooked
const NOT_COOKED = null
const day = (date: string) => new Date(`${date}T00:00:00.000Z`)
// The recipes someone can see, as Prisma finds them, from these people
const seenBy = (...people: number[]) => ({
  OR: [
    { public: true },
    { authorId: { in: people } },
    { savedBy: { some: { id: { in: people } } } },
  ],
})
// Out of a household, as the person is unless a test says otherwise
const SEEN_BY_USER = seenBy(USER)
// The day these tests are run on, as the server's clock has it
const TODAY = new Date('2026-10-12T12:00:00.000Z')

type Item = {
  id?: number
  key: string
  name: string
  amount: string
  recipes?: string[]
  mealIds?: number[]
  checked?: boolean
  position?: number
  custom?: boolean
}

// A list as stored, made from these meals for the 12th to the 14th
function storedList(mealIds: number[], items: Item[] = [], meals = 0) {
  return {
    mealIds,
    meals,
    firstDay: day('2026-10-12'),
    lastDay: day('2026-10-14'),
    items: items.map((item, index) => ({
      id: index + 1,
      recipes: [],
      mealIds: [],
      checked: false,
      position: index,
      custom: false,
      ...item,
    })),
  } as never
}

// Something the user added to the list themselves
const added = (name: string, item: Partial<Item> = {}): Item => ({
  key: name.toLowerCase(),
  name,
  amount: '',
  custom: true,
  ...item,
})

// The same recipe has the same id, wherever it's planned
const RECIPE_IDS: Record<string, number> = {
  Pancakes: 11,
  Chili: 12,
  Tacos: 13,
  Cornbread: 14,
}

const meal = (
  id: number,
  date: string,
  title: string,
  lines: string[][],
  slot = 'DINNER',
) =>
  ({
    id,
    date: day(date),
    slot,
    recipe: {
      id: RECIPE_IDS[title],
      title,
      ingredients: lines.map(([quantity, name]) => ({ quantity, name })),
    },
  }) as never

const plannedIds = (...ids: number[]) =>
  prisma.plannedMeal.findMany.mockResolvedValueOnce(
    ids.map(id => ({ id })) as never,
  )

// Makes the list, and says what it has checked off, by key
async function checksAfter(from: string) {
  prisma.shoppingList.upsert.mockResolvedValue(storedList([]))
  await shoppingListService.makeShoppingList(ME, from)
  const [{ create }] = prisma.shoppingList.upsert.mock.calls[0]
  const data = create.items?.createMany?.data
  return Object.fromEntries(
    (Array.isArray(data) ? data : []).map(item => [item.key, item.checked]),
  )
}

// What adding wrote to the list the user has
function addedData() {
  const [{ update }] = prisma.shoppingList.upsert.mock.calls[0]
  const data = update.items?.createMany?.data
  return Array.isArray(data) ? data : []
}
const addedNames = () => addedData().map(item => item.name)

// A list with this many things the user added, and something from the plan
const listWithAdded = (count: number, checked = false) =>
  storedList(
    [1],
    [
      { key: 'flour', name: 'Flour', amount: '3 cups' },
      ...Array.from({ length: count }, (_, index) =>
        added(`Thing ${index + 1}`, { checked }),
      ),
    ],
  )

// The last shop, for the 12th to the 14th: flour for the plan, milk bought,
// and paper towels still to buy
const lastShop = () =>
  storedList(
    [1, 2],
    [
      { key: 'flour', name: 'Flour', amount: '3 cups' },
      added('Milk', { checked: true }),
      added('Paper towels'),
    ],
    2,
  )

// Changes to the list run in a transaction, which these tests run in place
function runChanges(tx: typeof prisma = prisma) {
  prisma.$transaction.mockImplementation((async (
    change: (db: typeof prisma) => unknown,
  ) => change(tx)) as never)
}

// The lock a change to the list took, and when
function lockTaken(db: typeof prisma = prisma) {
  const [strings, ...values] = db.$executeRaw.mock.calls[0] as [
    TemplateStringsArray,
    ...unknown[],
  ]
  return {
    sql: strings.join('?'),
    values,
    at: db.$executeRaw.mock.invocationCallOrder[0],
  }
}

const LOCK = 'SELECT pg_advisory_xact_lock(?::int, ?::int)'

// Which of the plan's meals a read asked for
const mealsAsked = (call = 0) =>
  prisma.plannedMeal.findMany.mock.calls[call][0]?.where

beforeEach(() => {
  mockReset(prisma)
  runChanges()
  jest.useFakeTimers({
    now: TODAY,
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  })
})

afterEach(() => {
  jest.useRealTimers()
})

describe('server/shopping-list/shopping-list-service', () => {
  describe('getShoppingList', () => {
    it('says how many meals are planned when there’s no list yet', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)
      plannedIds(1, 2)

      await expect(
        shoppingListService.getShoppingList(ME, '2026-10-12'),
      ).resolves.toEqual({ planned: 2, changed: false })
      // Meals cooked already need nothing more
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            ...MINE,
            date: { gte: day('2026-10-12') },
            cookedOn: NOT_COOKED,
            recipe: SEEN_BY_USER,
          },
        }),
      )
    })

    it('returns the list, with the key and match each thing pairs by', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1, 2],
          [
            { key: 'flour', name: 'Flour', amount: '3 cups', checked: true },
            { key: 'kosher salt', name: 'Kosher salt', amount: '1 tsp' },
          ],
        ),
      )
      plannedIds(1, 2)
      plannedIds(1, 2)

      await expect(
        shoppingListService.getShoppingList(ME, '2026-10-12'),
      ).resolves.toEqual({
        list: {
          firstDay: '2026-10-12',
          lastDay: '2026-10-14',
          // Made before lists could be grouped, it counts every dish
          meals: 2,
          items: [
            {
              id: 1,
              key: 'flour',
              match: 'flour',
              name: 'Flour',
              amount: '3 cups',
              recipes: [],
              checked: true,
              // And it has no uses
              uses: { meals: [], dishes: [] },
              custom: false,
            },
            {
              id: 2,
              key: 'kosher salt',
              match: 'salt',
              name: 'Kosher salt',
              amount: '1 tsp',
              recipes: [],
              checked: false,
              uses: { meals: [], dishes: [] },
              custom: false,
            },
          ],
        },
        planned: 2,
        changed: false,
      })
    })

    it('says which things the user added, in the order they go', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1],
          [
            { key: 'flour', name: 'Flour', amount: '3 cups' },
            added('Paper towels'),
          ],
        ),
      )
      plannedIds(1)
      plannedIds(1)

      const { list } = await shoppingListService.getShoppingList(
        ME,
        '2026-10-12',
      )

      expect(list?.items).toEqual([
        expect.objectContaining({ name: 'Flour', custom: false }),
        {
          id: 2,
          key: 'paper towel',
          match: 'paper towel',
          name: 'Paper towels',
          amount: '',
          recipes: [],
          checked: false,
          uses: { meals: [], dishes: [] },
          custom: true,
        },
      ])
      // Things added keep their places when the list is made again, so they
      // can share one with something from the plan
      expect(prisma.shoppingList.findUnique).toHaveBeenCalledWith({
        where: { userId: USER },
        select: expect.objectContaining({
          items: expect.objectContaining({
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
          }),
        }),
      })
    })

    it('keys each thing by its name as the list has it, planned or added, so the same thing pairs however it’s written', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1],
          [
            // Kept by a key made another way, on a list made before
            { key: 'large onion', name: 'Onions', amount: '2' },
            // Kept by its name as it was added
            added('Onion'),
            added('Onion powder'),
          ],
        ),
      )
      plannedIds(1)
      plannedIds(1)

      const { list } = await shoppingListService.getShoppingList(
        ME,
        '2026-10-12',
      )

      expect(list?.items.map(({ key }) => key)).toEqual([
        'onion',
        'onion',
        'onion powder',
      ])
    })

    it('counts dishes eaten together as one meal', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList([1, 2], [], 1),
      )
      plannedIds(1, 2)
      plannedIds(1, 2)

      const { list } = await shoppingListService.getShoppingList(
        ME,
        '2026-10-12',
      )

      expect(list?.meals).toBe(1)
    })

    it('stays the same as days go by and meals pass', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(storedList([1, 2, 3]))
      // Meal 1 was yesterday, so it's no longer from today on
      plannedIds(2, 3)
      plannedIds(1, 2, 3)

      const { changed } = await shoppingListService.getShoppingList(
        ME,
        '2026-10-13',
      )

      expect(changed).toBe(false)
    })

    it('has none once the meals it was for are over', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1, 2],
          [
            { key: 'flour', name: 'Flour', amount: '3 cups' },
            // Bought, so the shop's done with it too
            added('Milk', { checked: true }),
          ],
        ),
      )
      plannedIds(5)

      await expect(
        shoppingListService.getShoppingList(ME, '2026-10-15'),
      ).resolves.toEqual({ planned: 1, changed: false })
    })

    it('shows just what the user added and hasn’t checked off once the shop is over', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1, 2],
          [
            { key: 'flour', name: 'Flour', amount: '3 cups' },
            added('Milk', { checked: true }),
            added('Paper towels'),
          ],
          2,
        ),
      )
      plannedIds(5)

      await expect(
        shoppingListService.getShoppingList(ME, '2026-10-15'),
      ).resolves.toEqual({
        // As the next shop starts it, with no meals yet
        list: {
          firstDay: '2026-10-15',
          lastDay: '2026-10-15',
          meals: 0,
          items: [
            expect.objectContaining({ name: 'Paper towels', custom: true }),
          ],
        },
        planned: 1,
        changed: false,
      })
      // Only adding to the list or making it starts the new shop
      expect(prisma.shoppingList.upsert).not.toHaveBeenCalled()
      expect(prisma.shoppingList.update).not.toHaveBeenCalled()
      expect(prisma.shoppingListItem.deleteMany).not.toHaveBeenCalled()
    })

    it.each([
      ['added to', [1, 2, 3], [1, 2, 3]],
      ['taken off', [1], [1]],
    ])('notices meals %s the plan', async (_, planned, kept) => {
      prisma.shoppingList.findUnique.mockResolvedValue(storedList([1, 2]))
      plannedIds(...planned)
      plannedIds(...kept)

      const { changed } = await shoppingListService.getShoppingList(
        ME,
        '2026-10-12',
      )

      expect(changed).toBe(true)
    })
  })

  describe('makeShoppingList', () => {
    it('makes the list from the meals planned from the day on', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-12', 'Pancakes', [['2 cups', 'flour']]),
        meal(2, '2026-10-13', 'Chili', [['1 lb', 'beef']]),
        meal(3, '2026-10-15', 'Pancakes', [['2 cups', 'flour']]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)
      prisma.shoppingList.upsert.mockImplementation(
        ({ create }) =>
          ({
            ...create,
            items: create.items?.createMany?.data,
          }) as never,
      )

      await expect(
        shoppingListService.makeShoppingList(ME, '2026-10-12'),
      ).resolves.toEqual({
        firstDay: '2026-10-12',
        lastDay: '2026-10-15',
        meals: 3,
        items: [
          expect.objectContaining({
            name: 'Beef',
            amount: '1 lb',
            recipes: ['Chili'],
            checked: false,
          }),
          expect.objectContaining({
            name: 'Flour',
            amount: '4 cups',
            recipes: ['Pancakes'],
            checked: false,
          }),
        ],
      })
      // Leaving out meals cooked already, with each meal's main dish first,
      // so the recipes that need a thing come in that order
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            ...MINE,
            date: { gte: day('2026-10-12') },
            cookedOn: NOT_COOKED,
            recipe: SEEN_BY_USER,
          },
          orderBy: [
            { date: 'asc' },
            { slot: 'asc' },
            { main: 'desc' },
            { id: 'asc' },
          ],
        }),
      )
      const [{ where, create, update }] =
        prisma.shoppingList.upsert.mock.calls[0]
      expect(where).toEqual({ userId: USER })
      expect(create).toMatchObject({
        userId: USER,
        mealIds: [1, 2, 3],
        firstDay: day('2026-10-12'),
        lastDay: day('2026-10-15'),
      })
      // Each item keeps the meals that need it
      expect(create.items?.createMany?.data).toEqual([
        expect.objectContaining({ key: 'beef', mealIds: [2], position: 0 }),
        expect.objectContaining({ key: 'flour', mealIds: [1, 3], position: 1 }),
      ])
      // Making it again replaces what was on it
      expect(update.items).toMatchObject({ deleteMany: {} })
    })

    it('keeps what each meal and dish needs, to group the list by', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-12', 'Pancakes', [['2 cups', 'flour']], 'BREAKFAST'),
        meal(2, '2026-10-13', 'Chili', [['1 lb', 'beef']]),
        meal(4, '2026-10-13', 'Cornbread', [['1 cup', 'flour']]),
        meal(3, '2026-10-15', 'Pancakes', [['2 cups', 'flour']], 'BREAKFAST'),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)
      prisma.shoppingList.upsert.mockResolvedValue(storedList([]))

      await shoppingListService.makeShoppingList(ME, '2026-10-12')

      const [{ create }] = prisma.shoppingList.upsert.mock.calls[0]
      // Chili and Cornbread are eaten together, so it's for 3 meals
      expect(create).toMatchObject({ mealIds: [1, 2, 4, 3], meals: 3 })
      const data = create.items?.createMany?.data
      const flour = (Array.isArray(data) ? data : []).find(
        item => item.key === 'flour',
      )
      expect(flour).toMatchObject({
        amount: '5 cups',
        uses: {
          meals: [
            {
              date: '2026-10-12',
              slot: 'breakfast',
              amount: '2 cups',
              dishes: ['Pancakes'],
            },
            {
              date: '2026-10-13',
              slot: 'dinner',
              amount: '1 cup',
              dishes: ['Cornbread'],
            },
            {
              date: '2026-10-15',
              slot: 'breakfast',
              amount: '2 cups',
              dishes: ['Pancakes'],
            },
          ],
          dishes: [
            { recipeId: 11, title: 'Pancakes', amount: '4 cups', meals: 2 },
            { recipeId: 14, title: 'Cornbread', amount: '1 cup', meals: 1 },
          ],
        },
      })
    })

    it('keeps checks while only meals on the last list need them', async () => {
      // Meal 2 came off the plan, and meal 3 went on
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-12', 'Chili', [
          ['1 lb', 'beef'],
          ['', 'salt'],
        ]),
        meal(3, '2026-10-13', 'Tacos', [
          ['1', 'onion'],
          ['', 'salt'],
        ]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1, 2],
          [
            // Needed by both meals before, so it's more than enough now
            {
              key: 'beef',
              name: 'Beef',
              amount: '2 lb',
              mealIds: [1, 2],
              checked: true,
            },
            {
              key: 'onion',
              name: 'Onion',
              amount: '1',
              mealIds: [2],
              checked: true,
            },
            {
              key: 'salt',
              name: 'Salt',
              amount: '',
              mealIds: [1],
              checked: true,
            },
          ],
        ),
      )

      await expect(checksAfter('2026-10-12')).resolves.toEqual({
        beef: true,
        onion: false,
        salt: false,
      })
    })

    it('starts over for meals planned after the last list', async () => {
      // Next week's meals need just what last week's did
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(5, '2026-10-19', 'Chili', [['1 lb', 'beef']]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1],
          [
            {
              key: 'beef',
              name: 'Beef',
              amount: '1 lb',
              mealIds: [1],
              checked: true,
            },
          ],
        ),
      )

      await expect(checksAfter('2026-10-19')).resolves.toEqual({
        beef: false,
      })
    })

    it('keeps checks on things whose keys are made another way now', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-12', 'Chili', [['2', 'bay leaves']]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1],
          [
            // As keys were made before
            {
              key: 'bay leave',
              name: 'Bay leaves',
              amount: '2',
              mealIds: [1],
              checked: true,
            },
          ],
        ),
      )

      await expect(checksAfter('2026-10-12')).resolves.toEqual({
        'bay leaf': true,
      })
    })

    it.each([
      ['one wasn’t', false],
      ['both were', true],
    ])(
      'checks things that now add up only when each was checked: %s',
      async (_, checked) => {
        prisma.plannedMeal.findMany.mockResolvedValue([
          meal(1, '2026-10-12', 'Pancakes', [['2 cups', 'flour']]),
          meal(2, '2026-10-13', 'Cornbread', [['1 cup', 'all-purpose flour']]),
        ])
        prisma.shoppingList.findUnique.mockResolvedValue(
          storedList(
            [1, 2],
            [
              {
                key: 'flour',
                name: 'Flour',
                amount: '2 cups',
                mealIds: [1],
                checked: true,
              },
              {
                key: 'all-purpose flour',
                name: 'All-purpose flour',
                amount: '1 cup',
                mealIds: [2],
                checked,
              },
            ],
          ),
        )

        await expect(checksAfter('2026-10-12')).resolves.toEqual({
          flour: checked,
        })
      },
    )

    it('leaves unchecked what a meal still needs, though some was checked', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-12', 'Pancakes', [
          ['3 cups', 'all-purpose flour'],
          ['', 'flour, for dusting'],
        ]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1],
          [
            // As keys were made before, when these were apart
            {
              key: 'all-purpose flour',
              name: 'All-purpose flour',
              amount: '3 cups',
              mealIds: [1],
              checked: false,
            },
            {
              key: 'flour',
              name: 'Flour',
              amount: '',
              mealIds: [1],
              checked: true,
            },
          ],
        ),
      )

      // Only the flour for dusting was there, not the 3 cups
      await expect(checksAfter('2026-10-12')).resolves.toEqual({
        flour: false,
      })
    })

    it('keeps checks on canned things named for how they’re cut', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-12', 'Chili', [['1 (14.5 oz) can', 'diced tomatoes']]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1],
          [
            {
              key: 'diced tomato',
              name: 'Diced tomatoes',
              amount: '1 can (14.5 oz)',
              mealIds: [1],
              checked: true,
            },
          ],
        ),
      )

      // As a list made this way names them, so its checks carry over
      await expect(checksAfter('2026-10-12')).resolves.toEqual({
        'diced tomato': true,
      })
    })

    it('keeps what the user added, checked off or not, while the shop isn’t over', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-12', 'Chili', [['1 lb', 'beef']]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1],
          [
            { key: 'beef', name: 'Beef', amount: '1 lb', mealIds: [1] },
            added('Milk', { checked: true, position: 4 }),
          ],
        ),
      )
      prisma.shoppingList.upsert.mockResolvedValue(
        storedList(
          [1],
          [
            { key: 'beef', name: 'Beef', amount: '1 lb', mealIds: [1] },
            added('Milk', { id: 2, checked: true, position: 4 }),
          ],
        ),
      )

      const list = await shoppingListService.makeShoppingList(ME, '2026-10-13')

      const [{ update }] = prisma.shoppingList.upsert.mock.calls[0]
      // Only what came from the plan is made again, in the same write
      expect(update.items).toMatchObject({ deleteMany: { custom: false } })
      expect(update.items?.createMany?.data).toEqual([
        expect.objectContaining({ key: 'beef', position: 0 }),
      ])
      expect(list?.items).toEqual([
        expect.objectContaining({ name: 'Beef', custom: false }),
        expect.objectContaining({ name: 'Milk', checked: true, custom: true }),
      ])
    })

    it('drops what the user added and checked off once the shop is over', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(5, '2026-10-19', 'Chili', [['1 lb', 'beef']]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1],
          [added('Milk', { checked: true }), added('Paper towels')],
        ),
      )
      prisma.shoppingList.upsert.mockResolvedValue(storedList([5]))

      await shoppingListService.makeShoppingList(ME, '2026-10-19')

      const [{ update }] = prisma.shoppingList.upsert.mock.calls[0]
      // What wasn't checked off is still needed, so it stays
      expect(update.items).toMatchObject({
        deleteMany: { OR: [{ custom: false }, { checked: true }] },
      })
    })

    it('doesn’t carry checks from what the user added to what the plan needs', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-12', 'Pancakes', [['1 cup', 'milk']]),
      ])
      // Even one that somehow names the meal, as only the plan's items can
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList([1], [added('Milk', { checked: true, mealIds: [1] })]),
      )

      // The milk they bought may not be enough for the pancakes
      await expect(checksAfter('2026-10-12')).resolves.toEqual({
        milk: false,
      })
    })

    it('takes turns with adding to the list, reading and saving it in turn', async () => {
      // A transaction of its own, to tell what's read and written in it
      const tx = mockDeep<PrismaClient>()
      runChanges(tx as never)
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-19', 'Chili', [['1 lb', 'beef']]),
      ])
      tx.shoppingList.findUnique.mockResolvedValue(
        storedList([], [added('Milk')]),
      )
      tx.shoppingList.upsert.mockResolvedValue(storedList([1]))

      await shoppingListService.makeShoppingList(ME, '2026-10-19')

      // The lock adding takes, so an add can't start a new shop over the list
      // made here, or make a list at the same time
      const made = lockTaken(tx as never)
      expect(made.sql).toBe(LOCK)
      expect(made.values).toEqual([expect.any(Number), USER])
      // Before it reads the list, so it keeps what an add just put on it
      const [read] = tx.shoppingList.findUnique.mock.invocationCallOrder
      expect(made.at).toBeLessThan(read)
      expect(tx.shoppingList.upsert).toHaveBeenCalledTimes(1)
      expect(prisma.shoppingList.findUnique).not.toHaveBeenCalled()
      expect(prisma.shoppingList.upsert).not.toHaveBeenCalled()

      runChanges()
      prisma.shoppingList.findUnique.mockResolvedValue(storedList([1]))
      prisma.shoppingList.upsert.mockResolvedValue(storedList([1]))
      await shoppingListService.addItems(ME, '2026-10-19', ['Eggs'])
      expect(lockTaken().values).toEqual(made.values)
    })

    it.each([
      [
        'keeping what the user added, checked off or not, while the shop isn’t over',
        '2026-10-13',
        { custom: false },
      ],
      [
        'keeping only what the user added and hasn’t checked off once the shop is over',
        '2026-10-19',
        { OR: [{ custom: false }, { checked: true }] },
      ],
    ])(
      'makes a list whose plan has nothing planned any more with no meals, %s',
      async (_, from, dropped) => {
        prisma.plannedMeal.findMany.mockResolvedValue([])
        prisma.shoppingList.findUnique.mockResolvedValue(
          storedList(
            [1],
            [
              { key: 'beef', name: 'Beef', amount: '1 lb', mealIds: [1] },
              added('Milk', { checked: true }),
              added('Paper towels'),
            ],
            1,
          ),
        )
        // Saved as the write says, with what it keeps of the list
        const { items } = storedList(
          [],
          [added('Paper towels', { id: 3 })],
        ) as { items: unknown }
        prisma.shoppingList.upsert.mockImplementation(
          ({ update }) => ({ ...update, items }) as never,
        )

        const list = await shoppingListService.makeShoppingList(ME, from)

        const [{ update }] = prisma.shoppingList.upsert.mock.calls[0]
        // Nothing from the plan, for the day alone
        expect(update).toMatchObject({
          mealIds: [],
          meals: 0,
          firstDay: day(from),
          lastDay: day(from),
        })
        expect(update.items).toMatchObject({ deleteMany: dropped })
        expect(update.items?.createMany?.data).toEqual([])
        expect(list).toEqual({
          firstDay: from,
          lastDay: from,
          meals: 0,
          items: [
            expect.objectContaining({ name: 'Paper towels', custom: true }),
          ],
        })
      },
    )

    it('makes nothing when no meals are planned and there’s no list', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([])
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)

      await expect(
        shoppingListService.makeShoppingList(ME, '2026-10-12'),
      ).resolves.toBeUndefined()
      expect(prisma.shoppingList.upsert).not.toHaveBeenCalled()
    })
  })

  describe('addItems', () => {
    beforeEach(() => {
      prisma.shoppingList.findUnique.mockResolvedValue(storedList([1]))
      prisma.shoppingList.upsert.mockResolvedValue(storedList([1]))
    })

    it('adds things to the list, and gives the list', async () => {
      prisma.shoppingList.upsert.mockResolvedValue(
        storedList([1], [added('Milk')]),
      )

      await expect(
        shoppingListService.addItems(ME, '2026-10-12', ['Milk']),
      ).resolves.toEqual({
        firstDay: '2026-10-12',
        lastDay: '2026-10-14',
        meals: 1,
        items: [
          {
            id: 1,
            key: 'milk',
            match: 'milk',
            name: 'Milk',
            amount: '',
            recipes: [],
            checked: false,
            uses: { meals: [], dishes: [] },
            custom: true,
          },
        ],
      })
      expect(addedData()).toEqual([
        {
          key: 'milk',
          name: 'Milk',
          amount: '',
          recipes: [],
          mealIds: [],
          uses: { meals: [], dishes: [] },
          custom: true,
          position: 0,
        },
      ])
    })

    it('takes turns with other adds to the same list', async () => {
      await shoppingListService.addItems(ME, '2026-10-12', ['Milk'])

      const { sql, values, at } = lockTaken()
      expect(sql).toBe(LOCK)
      expect(values).toEqual([expect.any(Number), USER])
      // Before it reads the list, so it reads what the last add left
      const [read] = prisma.shoppingList.findUnique.mock.invocationCallOrder
      expect(at).toBeLessThan(read)
    })

    it.each([
      ['  milk  ', 'Milk'],
      ['paper   towels', 'Paper towels'],
      ['Eggs.', 'Eggs'],
      ['bread!?', 'Bread'],
      ['tea .', 'Tea'],
      ['éclairs', 'Éclairs'],
      ['x', 'X'],
      ['iPhone charger', 'iPhone charger'],
      ['2 lemons', '2 lemons'],
      ['salt and Pepper', 'Salt and Pepper'],
    ])('tidies “%s” to “%s”', async (name, tidied) => {
      await shoppingListService.addItems(ME, '2026-10-12', [name])

      expect(addedNames()).toEqual([tidied])
    })

    it('leaves out names with nothing left once tidied', async () => {
      await shoppingListService.addItems(ME, '2026-10-12', ['...', 'Milk'])

      expect(addedNames()).toEqual(['Milk'])
    })

    it('adds each thing once, matching names ignoring case', async () => {
      await shoppingListService.addItems(ME, '2026-10-12', [
        'Milk',
        'milk.',
        'MILK',
        'Eggs',
      ])

      expect(addedNames()).toEqual(['Milk', 'Eggs'])
    })

    it('skips what the user added before and hasn’t checked off', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList([1], [added('Milk')]),
      )

      await shoppingListService.addItems(ME, '2026-10-12', ['milk', 'Eggs'])

      expect(addedNames()).toEqual(['Eggs'])
      const [{ update }] = prisma.shoppingList.upsert.mock.calls[0]
      expect(update.items).not.toHaveProperty('updateMany')
    })

    it('checks back on what the user added and checked off, as it’s needed again', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList([1], [added('Milk', { id: 3, checked: true })]),
      )

      await shoppingListService.addItems(ME, '2026-10-12', ['milk'])

      expect(addedNames()).toEqual([])
      const [{ update }] = prisma.shoppingList.upsert.mock.calls[0]
      expect(update.items).toMatchObject({
        updateMany: { where: { id: { in: [3] } }, data: { checked: false } },
      })
    })

    it('adds what the plan needs too, as the user wants more of it', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList([1], [{ key: 'milk', name: 'Milk', amount: '1 cup' }]),
      )

      await shoppingListService.addItems(ME, '2026-10-12', ['milk'])

      expect(addedNames()).toEqual(['Milk'])
    })

    it('puts things after everything on the list', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1],
          [
            { key: 'flour', name: 'Flour', amount: '3 cups', position: 0 },
            added('Milk', { position: 6 }),
            { key: 'beef', name: 'Beef', amount: '1 lb', position: 1 },
          ],
        ),
      )

      await shoppingListService.addItems(ME, '2026-10-12', ['Eggs', 'Tea'])

      expect(addedData().map(item => item.position)).toEqual([7, 8])
    })

    it('keeps the list where it is while the shop isn’t over', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList([1], [{ key: 'flour', name: 'Flour', amount: '3 cups' }]),
      )

      await shoppingListService.addItems(ME, '2026-10-14', ['Milk'])

      const [{ update }] = prisma.shoppingList.upsert.mock.calls[0]
      expect(update).not.toHaveProperty('firstDay')
      expect(update).not.toHaveProperty('mealIds')
      expect(update.items).not.toHaveProperty('deleteMany')
    })

    it('makes a list with no meals when the user has none', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)

      await shoppingListService.addItems(ME, '2026-10-12', ['Milk'])

      const [{ where, create }] = prisma.shoppingList.upsert.mock.calls[0]
      expect(where).toEqual({ userId: USER })
      expect(create).toMatchObject({
        userId: USER,
        mealIds: [],
        meals: 0,
        firstDay: day('2026-10-12'),
        lastDay: day('2026-10-12'),
        items: {
          createMany: {
            data: [expect.objectContaining({ name: 'Milk', position: 0 })],
          },
        },
      })
    })

    it('starts a new shop when the last one is over', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1, 2],
          [
            { key: 'flour', name: 'Flour', amount: '3 cups', position: 0 },
            added('Milk', { id: 7, checked: true, position: 8 }),
            added('Paper towels', { position: 5 }),
          ],
          2,
        ),
      )

      await shoppingListService.addItems(ME, '2026-10-15', [
        'Milk',
        'Paper towels',
        'Tea',
      ])

      const [{ update }] = prisma.shoppingList.upsert.mock.calls[0]
      // With no meals, from today
      expect(update).toMatchObject({
        mealIds: [],
        meals: 0,
        firstDay: day('2026-10-15'),
        lastDay: day('2026-10-15'),
      })
      // Keeping only what was added and not checked off
      expect(update.items).toMatchObject({
        deleteMany: { OR: [{ custom: false }, { checked: true }] },
      })
      expect(update.items).not.toHaveProperty('updateMany')
      // The milk bought last time goes, so it's added again, after what stays
      expect(addedData().map(({ name, position }) => [name, position])).toEqual(
        [
          ['Milk', 6],
          ['Tea', 7],
        ],
      )
    })

    describe('with the limit on things added', () => {
      // What the plan needs doesn't count toward it
      it('adds up to it', async () => {
        prisma.shoppingList.findUnique.mockResolvedValue(listWithAdded(98))

        await shoppingListService.addItems(ME, '2026-10-12', ['Milk', 'Eggs'])

        expect(addedNames()).toEqual(['Milk', 'Eggs'])
      })

      it('adds nothing past it', async () => {
        prisma.shoppingList.findUnique.mockResolvedValue(listWithAdded(99))

        await expect(
          shoppingListService.addItems(ME, '2026-10-12', ['Milk', 'Eggs']),
        ).resolves.toEqual({
          error: 'TOO_MANY_ITEMS',
          message:
            'Your list can keep up to 100 things you’ve added. Remove some to add more.',
        })
        expect(prisma.shoppingList.upsert).not.toHaveBeenCalled()
      })

      it('counts things checked off', async () => {
        prisma.shoppingList.findUnique.mockResolvedValue(
          listWithAdded(100, true),
        )

        await expect(
          shoppingListService.addItems(ME, '2026-10-12', ['Milk']),
        ).resolves.toMatchObject({ error: 'TOO_MANY_ITEMS' })
      })

      it('checks things back on at it, as that adds nothing', async () => {
        prisma.shoppingList.findUnique.mockResolvedValue(
          listWithAdded(100, true),
        )

        await shoppingListService.addItems(ME, '2026-10-12', ['Thing 1'])

        const [{ update }] = prisma.shoppingList.upsert.mock.calls[0]
        expect(update.items).toMatchObject({
          updateMany: { where: { id: { in: [2] } } },
        })
      })

      it('counts only what stays when a new shop starts', async () => {
        prisma.shoppingList.findUnique.mockResolvedValue(
          listWithAdded(100, true),
        )

        await shoppingListService.addItems(ME, '2026-10-15', ['Milk'])

        expect(addedNames()).toEqual(['Milk'])
      })
    })
  })

  describe('removeItem', () => {
    it('takes turns with adding, so an add can’t check back on what’s removed', async () => {
      prisma.shoppingListItem.deleteMany.mockResolvedValue({ count: 1 })

      await shoppingListService.removeItem(ME, 4)

      const { sql, values, at } = lockTaken()
      expect(sql).toBe(LOCK)
      expect(values).toEqual([expect.any(Number), USER])
      const [removed] =
        prisma.shoppingListItem.deleteMany.mock.invocationCallOrder
      expect(at).toBeLessThan(removed)
    })

    it('removes only what the user added to their own list', async () => {
      prisma.shoppingListItem.deleteMany.mockResolvedValue({ count: 1 })

      await expect(shoppingListService.removeItem(ME, 4)).resolves.toBe(true)
      // What the plan needs stays while it's planned
      expect(prisma.shoppingListItem.deleteMany).toHaveBeenCalledWith({
        where: { id: 4, custom: true, list: MINE },
      })
    })

    it('says when it isn’t there to remove', async () => {
      prisma.shoppingListItem.deleteMany.mockResolvedValue({ count: 0 })

      await expect(shoppingListService.removeItem(ME, 4)).resolves.toBe(false)
    })
  })

  describe('checkItem', () => {
    type Stored = {
      lastDay: Date
      items: { id: number; custom: boolean; checked: boolean }[]
    }

    // The user's list, as checking things off writes it
    function keepList(list: Stored) {
      let stored = list
      prisma.shoppingList.findUnique.mockImplementation(
        (async () => stored) as never,
      )
      // A new shop keeps only what was added and not checked off
      prisma.shoppingList.update.mockImplementation((async ({
        data,
      }: {
        data: object
      }) => {
        stored = {
          ...stored,
          ...data,
          items: stored.items.filter(item => item.custom && !item.checked),
        }
        return {}
      }) as never)
      prisma.shoppingListItem.updateMany.mockImplementation((async ({
        where,
        data,
      }: {
        where: { id: number }
        data: { checked: boolean }
      }) => {
        const found = stored.items.some(item => item.id === where.id)
        stored = {
          ...stored,
          items: stored.items.map(item =>
            item.id === where.id ? { ...item, ...data } : item,
          ),
        }
        return { count: found ? 1 : 0 }
      }) as never)
    }

    it('starts the new shop before checking off on a list whose shop is over', async () => {
      keepList(lastShop())

      await expect(
        shoppingListService.checkItem(ME, 3, true, '2026-10-16'),
      ).resolves.toBe(true)

      // As adding starts it: no meals, from today, and only what was added
      // and not checked off
      expect(prisma.shoppingList.update).toHaveBeenCalledWith({
        where: { userId: USER },
        data: {
          mealIds: [],
          meals: 0,
          firstDay: day('2026-10-16'),
          lastDay: day('2026-10-16'),
          items: { deleteMany: { OR: [{ custom: false }, { checked: true }] } },
        },
        select: { id: true },
      })
      // In turn with adding and making the list, reading it first
      const { sql, at } = lockTaken()
      expect(sql).toBe(LOCK)
      const [read] = prisma.shoppingList.findUnique.mock.invocationCallOrder
      const [started] = prisma.shoppingList.update.mock.invocationCallOrder
      const [checked] =
        prisma.shoppingListItem.updateMany.mock.invocationCallOrder
      expect(at).toBeLessThan(read)
      expect(read).toBeLessThan(started)
      expect(started).toBeLessThan(checked)

      // So the list still has it, checked off in the shop it was bought in
      prisma.plannedMeal.findMany.mockResolvedValue([])
      const { list } = await shoppingListService.getShoppingList(
        ME,
        '2026-10-16',
      )
      expect(list).toMatchObject({
        firstDay: '2026-10-16',
        lastDay: '2026-10-16',
        meals: 0,
        items: [{ name: 'Paper towels', checked: true, custom: true }],
      })
    })

    it('checks off on the list as it is while the shop isn’t over', async () => {
      keepList(lastShop())

      await shoppingListService.checkItem(ME, 1, true, '2026-10-14')

      expect(prisma.shoppingList.update).not.toHaveBeenCalled()
      expect(prisma.shoppingListItem.updateMany).toHaveBeenCalledWith({
        where: { id: 1, list: MINE },
        data: { checked: true },
      })
    })

    it('checks off on the list as it is for a page that doesn’t say the day', async () => {
      keepList(lastShop())

      await shoppingListService.checkItem(ME, 3, true)

      expect(prisma.shoppingList.findUnique).not.toHaveBeenCalled()
      expect(prisma.shoppingList.update).not.toHaveBeenCalled()
      expect(prisma.shoppingListItem.updateMany).toHaveBeenCalled()
    })

    it('checks off only items on the user’s own list', async () => {
      prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 1 })

      await expect(shoppingListService.checkItem(ME, 4, true)).resolves.toBe(
        true,
      )
      expect(prisma.shoppingListItem.updateMany).toHaveBeenCalledWith({
        where: { id: 4, list: MINE },
        data: { checked: true },
      })
    })

    it('says when the item isn’t on their list', async () => {
      prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 0 })

      await expect(shoppingListService.checkItem(ME, 4, false)).resolves.toBe(
        false,
      )
    })
  })

  describe('what the list reads of the plan', () => {
    const SAM = 8

    // The person is in the household with Sam
    function withSam() {
      prisma.householdMember.findUnique.mockResolvedValue({
        householdId: HOUSEHOLD,
      } as never)
      prisma.household.findUnique.mockResolvedValue({
        name: '',
        members: [
          { userId: USER, user: { name: 'Alex', email: 'alex@example.com' } },
          { userId: SAM, user: { name: 'Sam', email: 'sam@example.com' } },
        ],
      } as never)
    }

    it.each([
      ['the household’s plan', HOME],
      ['the person’s own plan', ME],
    ])(
      'reads only meals with recipes the household can see now, on %s',
      async (_, scope) => {
        withSam()
        prisma.plannedMeal.findMany.mockResolvedValue([])

        await expect(
          shoppingListService.makeShoppingList(scope, '2026-10-12'),
        ).resolves.toBeUndefined()

        // A meal whose recipe went with someone who left, or was made
        // private, stays on the plan but isn't read through the list
        expect(mealsAsked()).toMatchObject({ recipe: seenBy(USER, SAM) })
        expect(prisma.household.findUnique).toHaveBeenCalledWith(
          expect.objectContaining({ where: { id: HOUSEHOLD } }),
        )
      },
    )

    it('counts the meals planned as the list reads them', async () => {
      withSam()
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)
      plannedIds(1)

      await expect(
        shoppingListService.getShoppingList(HOME, '2026-10-12'),
      ).resolves.toEqual({ planned: 1, changed: false })
      expect(mealsAsked()).toEqual({
        ...OURS,
        date: { gte: day('2026-10-12') },
        cookedOn: NOT_COOKED,
        recipe: seenBy(USER, SAM),
      })
    })

    it('reads no meals from before yesterday, whatever day the browser says', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-11', 'Chili', [['1 lb', 'beef']]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)
      prisma.shoppingList.upsert.mockResolvedValue(storedList([1]))

      // Meals long over can stay on the plan when someone leaves, whose
      // recipes the plan's people no longer see
      await shoppingListService.makeShoppingList(ME, '2026-10-01')

      expect(mealsAsked()).toMatchObject({ date: { gte: day('2026-10-11') } })
      const [{ create }] = prisma.shoppingList.upsert.mock.calls[0]
      expect(create).toMatchObject({ firstDay: day('2026-10-11') })

      plannedIds()
      await shoppingListService.getShoppingList(ME, '2026-10-01')
      expect(mealsAsked(1)).toMatchObject({ date: { gte: day('2026-10-11') } })
    })

    it('counts yesterday in UTC, whatever the time of day', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([])

      await shoppingListService.makeShoppingList(
        ME,
        '2026-10-20',
        new Date('2026-10-25T00:05:00.000Z'),
      )

      expect(mealsAsked()).toMatchObject({ date: { gte: day('2026-10-24') } })
    })
  })

  describe('the household’s list', () => {
    it('is the household’s, compared with the household’s plan', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(storedList([1, 2]))
      plannedIds(1, 2, 3)
      plannedIds(1, 2)

      await expect(
        shoppingListService.getShoppingList(HOME, '2026-10-12'),
      ).resolves.toMatchObject({ planned: 3, changed: true })
      expect(prisma.shoppingList.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: OURS }),
      )
      expect(prisma.plannedMeal.findMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: {
            ...OURS,
            date: { gte: day('2026-10-12') },
            cookedOn: NOT_COOKED,
            recipe: SEEN_BY_USER,
          },
        }),
      )
      expect(prisma.plannedMeal.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ where: { ...OURS, id: { in: [1, 2] } } }),
      )
    })

    it('is made from the household’s plan, and the person’s from theirs', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-12', 'Chili', [['1 lb', 'beef']]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)
      prisma.shoppingList.upsert.mockResolvedValue(storedList([1]))

      await shoppingListService.makeShoppingList(HOME, '2026-10-12')
      await shoppingListService.makeShoppingList(ME, '2026-10-12')

      for (const [call, plan] of [
        [1, OURS],
        [2, MINE],
      ] as const) {
        expect(prisma.plannedMeal.findMany).toHaveBeenNthCalledWith(
          call,
          expect.objectContaining({
            where: {
              ...plan,
              date: { gte: day('2026-10-12') },
              cookedOn: NOT_COOKED,
              recipe: SEEN_BY_USER,
            },
          }),
        )
      }
      const [[householdList], [ownList]] = prisma.shoppingList.upsert.mock.calls
      expect(householdList.where).toEqual(OURS)
      expect(householdList.create).toMatchObject({
        ...OURS,
        mealIds: [1],
      })
      expect(householdList.create).not.toHaveProperty('userId')
      expect(ownList.where).toEqual({ userId: USER })
      expect(ownList.create).not.toHaveProperty('householdId')
    })

    it('takes a lock of its own, not the one of a person with the same id', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)
      prisma.shoppingList.upsert.mockResolvedValue(storedList([]))

      await shoppingListService.addItems(HOME, '2026-10-12', ['Milk'])
      await shoppingListService.addItems(
        { name: 'me', userId: HOUSEHOLD },
        '2026-10-12',
        ['Milk'],
      )

      const household = lockTaken()
      expect(household.sql).toBe(LOCK)
      expect(household.values).toEqual([expect.any(Number), HOUSEHOLD])
      const [, ...person] = prisma.$executeRaw.mock.calls[1]
      expect(person).toEqual([expect.any(Number), HOUSEHOLD])
      expect(person[0]).not.toBe(household.values[0])
    })

    it('has things added to it, making one for the household', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)
      prisma.shoppingList.upsert.mockResolvedValue(storedList([]))

      await shoppingListService.addItems(HOME, '2026-10-12', ['Milk'])

      expect(prisma.shoppingList.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: OURS }),
      )
      const [{ where, create }] = prisma.shoppingList.upsert.mock.calls[0]
      expect(where).toEqual(OURS)
      expect(create).toMatchObject(OURS)
      expect(create).not.toHaveProperty('userId')
    })

    it('starts a new shop on the household’s list, and checks off only on it', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(lastShop())
      prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 1 })

      await expect(
        shoppingListService.checkItem(HOME, 3, true, '2026-10-16'),
      ).resolves.toBe(true)

      expect(prisma.shoppingList.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: OURS }),
      )
      expect(prisma.shoppingListItem.updateMany).toHaveBeenCalledWith({
        where: { id: 3, list: OURS },
        data: { checked: true },
      })
    })

    it('has only what was added to it removed', async () => {
      prisma.shoppingListItem.deleteMany.mockResolvedValue({ count: 0 })

      // On the person's own list, or another household's, it isn't found
      await expect(shoppingListService.removeItem(HOME, 4)).resolves.toBe(false)
      expect(prisma.shoppingListItem.deleteMany).toHaveBeenCalledWith({
        where: { id: 4, custom: true, list: OURS },
      })
    })
  })
})
