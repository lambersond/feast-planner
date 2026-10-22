/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import * as shoppingListService from './shopping-list-service'
import prismaClient from '@/lib/prisma'
import type { PrismaClient } from '@prisma/client'

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const USER = 7
// eslint-disable-next-line unicorn/no-null -- what Prisma finds when there's no list
const NO_LIST = null
// eslint-disable-next-line unicorn/no-null -- how Prisma finds meals not cooked
const NOT_COOKED = null
const day = (date: string) => new Date(`${date}T00:00:00.000Z`)

type Item = {
  key: string
  name: string
  amount: string
  recipes?: string[]
  mealIds?: number[]
  checked?: boolean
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
      ...item,
    })),
  } as never
}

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
  await shoppingListService.makeShoppingList(USER, from)
  const [{ create }] = prisma.shoppingList.upsert.mock.calls[0]
  const data = create.items?.createMany?.data
  return Object.fromEntries(
    (Array.isArray(data) ? data : []).map(item => [item.key, item.checked]),
  )
}

beforeEach(() => {
  mockReset(prisma)
})

describe('server/shopping-list/shopping-list-service', () => {
  describe('getShoppingList', () => {
    it('says how many meals are planned when there’s no list yet', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)
      plannedIds(1, 2)

      await expect(
        shoppingListService.getShoppingList(USER, '2026-10-12'),
      ).resolves.toEqual({ planned: 2, changed: false })
      // Meals cooked already need nothing more
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: USER,
            date: { gte: day('2026-10-12') },
            cookedOn: NOT_COOKED,
          },
        }),
      )
    })

    it('returns the list, without the keys it keeps checks by', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1, 2],
          [{ key: 'flour', name: 'Flour', amount: '3 cups', checked: true }],
        ),
      )
      plannedIds(1, 2)
      plannedIds(1, 2)

      await expect(
        shoppingListService.getShoppingList(USER, '2026-10-12'),
      ).resolves.toEqual({
        list: {
          firstDay: '2026-10-12',
          lastDay: '2026-10-14',
          // Made before lists could be grouped, it counts every dish
          meals: 2,
          items: [
            {
              id: 1,
              name: 'Flour',
              amount: '3 cups',
              recipes: [],
              checked: true,
              // And it has no uses
              uses: { meals: [], dishes: [] },
            },
          ],
        },
        planned: 2,
        changed: false,
      })
    })

    it('counts dishes eaten together as one meal', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList([1, 2], [], 1),
      )
      plannedIds(1, 2)
      plannedIds(1, 2)

      const { list } = await shoppingListService.getShoppingList(
        USER,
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
        USER,
        '2026-10-13',
      )

      expect(changed).toBe(false)
    })

    it('has none once the meals it was for are over', async () => {
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList([1, 2], [{ key: 'flour', name: 'Flour', amount: '3 cups' }]),
      )
      plannedIds(5)

      await expect(
        shoppingListService.getShoppingList(USER, '2026-10-15'),
      ).resolves.toEqual({ planned: 1, changed: false })
    })

    it.each([
      ['added to', [1, 2, 3], [1, 2, 3]],
      ['taken off', [1], [1]],
    ])('notices meals %s the plan', async (_, planned, kept) => {
      prisma.shoppingList.findUnique.mockResolvedValue(storedList([1, 2]))
      plannedIds(...planned)
      plannedIds(...kept)

      const { changed } = await shoppingListService.getShoppingList(
        USER,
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
        shoppingListService.makeShoppingList(USER, '2026-10-12'),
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
      // Leaving out meals cooked already
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: USER,
            date: { gte: day('2026-10-12') },
            cookedOn: NOT_COOKED,
          },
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

      await shoppingListService.makeShoppingList(USER, '2026-10-12')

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

    it('makes nothing when no meals are planned', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([])
      prisma.shoppingList.findUnique.mockResolvedValue(NO_LIST)

      await expect(
        shoppingListService.makeShoppingList(USER, '2026-10-12'),
      ).resolves.toBeUndefined()
      expect(prisma.shoppingList.upsert).not.toHaveBeenCalled()
    })
  })

  describe('checkItem', () => {
    it('checks off only items on the user’s own list', async () => {
      prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 1 })

      await expect(shoppingListService.checkItem(USER, 4, true)).resolves.toBe(
        true,
      )
      expect(prisma.shoppingListItem.updateMany).toHaveBeenCalledWith({
        where: { id: 4, list: { userId: USER } },
        data: { checked: true },
      })
    })

    it('says when the item isn’t on their list', async () => {
      prisma.shoppingListItem.updateMany.mockResolvedValue({ count: 0 })

      await expect(shoppingListService.checkItem(USER, 4, false)).resolves.toBe(
        false,
      )
    })
  })
})
