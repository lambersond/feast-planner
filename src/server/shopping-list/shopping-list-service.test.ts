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
const day = (date: string) => new Date(`${date}T00:00:00.000Z`)

type Item = {
  key: string
  name: string
  amount: string
  recipes?: string[]
  checked?: boolean
}

// A list as stored, made from these meals
function storedList(mealIds: number[], items: Item[] = []) {
  return {
    mealIds,
    firstDay: day('2026-10-12'),
    lastDay: day('2026-10-14'),
    items: items.map((item, index) => ({
      id: index + 1,
      recipes: [],
      checked: false,
      ...item,
    })),
  } as never
}

const meal = (id: number, date: string, title: string, lines: string[][]) =>
  ({
    id,
    date: day(date),
    recipe: {
      title,
      ingredients: lines.map(([quantity, name]) => ({ quantity, name })),
    },
  }) as never

const plannedIds = (...ids: number[]) =>
  prisma.plannedMeal.findMany.mockResolvedValueOnce(
    ids.map(id => ({ id })) as never,
  )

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
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: USER, date: { gte: day('2026-10-12') } },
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
          meals: 2,
          items: [
            {
              id: 1,
              name: 'Flour',
              amount: '3 cups',
              recipes: [],
              checked: true,
            },
          ],
        },
        planned: 2,
        changed: false,
      })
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
      const [{ where, create, update }] =
        prisma.shoppingList.upsert.mock.calls[0]
      expect(where).toEqual({ userId: USER })
      expect(create).toMatchObject({
        userId: USER,
        mealIds: [1, 2, 3],
        firstDay: day('2026-10-12'),
        lastDay: day('2026-10-15'),
      })
      // Making it again replaces what was on it
      expect(update.items).toMatchObject({ deleteMany: {} })
    })

    it('keeps what was checked off, unless the amount needed changed', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        meal(1, '2026-10-12', 'Chili', [
          ['1 lb', 'beef'],
          ['2 cups', 'beans'],
        ]),
      ])
      prisma.shoppingList.findUnique.mockResolvedValue(
        storedList(
          [1],
          [
            { key: 'beef', name: 'Beef', amount: '1 lb', checked: true },
            { key: 'bean', name: 'Beans', amount: '1 cup', checked: true },
          ],
        ),
      )
      prisma.shoppingList.upsert.mockResolvedValue(storedList([1]))

      await shoppingListService.makeShoppingList(USER, '2026-10-12')

      const [{ create }] = prisma.shoppingList.upsert.mock.calls[0]
      expect(create.items?.createMany?.data).toEqual([
        expect.objectContaining({ key: 'bean', checked: false, position: 0 }),
        expect.objectContaining({ key: 'beef', checked: true, position: 1 }),
      ])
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
