/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { findMealsHad, findRecipesToMatch } from './pantry-repository'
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
const SINCE = new Date('2026-12-12T00:00:00.000Z')
const TODAY = new Date('2026-12-26T00:00:00.000Z')

type MealsQuery = {
  where: {
    AND: [{ OR: Record<string, unknown>[] }, { OR: Record<string, unknown>[] }]
  }
  orderBy: unknown[]
  take: number
  select: Record<string, unknown>
}

// The one query of the plan's meals, as it was asked
const query = () => {
  expect(prisma.plannedMeal.findMany).toHaveBeenCalledTimes(1)
  const [asked] = prisma.plannedMeal.findMany.mock.calls[0]
  return asked as unknown as MealsQuery
}

beforeEach(() => {
  mockReset(prisma)
  prisma.plannedMeal.findMany.mockResolvedValue([])
})

// Recipes by id, newest first, and their lines, as the database gives
// them: the newest recipe's first
const recipes = (count: number, newest = count) =>
  Array.from({ length: count }, (_, index) => ({ id: newest - index }))
const linesOf = (recipeIds: number[], each: number) =>
  recipeIds.flatMap(recipeId =>
    Array.from({ length: each }, (_, index) => ({
      recipeId,
      quantity: '1 cup',
      name: `thing ${index + 1}`,
    })),
  )

describe('server/pantry/pantry-repository', () => {
  describe('findMealsHad', () => {
    it('reads the household’s plan and the person’s own, not other members’ own', async () => {
      const home: PlanScope = {
        name: 'household',
        userId: USER,
        householdId: HOUSEHOLD,
      }

      await findMealsHad(home, SINCE, TODAY)

      const plans = query().where.AND[0].OR
      const [household, own] = plans
      expect(plans).toHaveLength(2)
      expect(household).toEqual({ householdId: HOUSEHOLD })
      expect(own).toMatchObject({ userId: USER })
      expect(own.householdId).toBeNull()
    })

    it('reads only the person’s own plan out of a household', async () => {
      await findMealsHad({ name: 'me', userId: USER }, SINCE, TODAY)

      const plans = query().where.AND[0].OR
      expect(plans).toHaveLength(1)
      expect(plans[0]).toMatchObject({ userId: USER })
      expect(plans[0].householdId).toBeNull()
    })

    it('reads meals cooked in those days, or planned before today and not marked, as the meal picker counts them', async () => {
      await findMealsHad({ name: 'me', userId: USER }, SINCE, TODAY)

      const [cooked, notMarked] = query().where.AND[1].OR
      expect(cooked).toEqual({ cookedOn: { gte: SINCE, lte: TODAY } })
      expect(notMarked).toMatchObject({ date: { gte: SINCE, lt: TODAY } })
      expect(notMarked.cookedOn).toBeNull()
    })

    it('reads up to 200 meals, the latest first, each with its recipe’s title and ingredients in the same query', async () => {
      await findMealsHad({ name: 'me', userId: USER }, SINCE, TODAY)

      const { take, orderBy, select } = query()
      expect(take).toBe(200)
      expect(orderBy[0]).toEqual({ date: 'desc' })
      expect(select).toEqual({
        id: true,
        date: true,
        cookedOn: true,
        recipe: {
          select: {
            title: true,
            ingredients: {
              orderBy: { position: 'asc' },
              select: { quantity: true, name: true },
            },
          },
        },
      })
    })
  })

  describe('findRecipesToMatch', () => {
    it('reads the newest 501 recipes the people saved, by id only, then their lines in order, by what’s counted only', async () => {
      prisma.recipe.findMany.mockResolvedValue(recipes(2) as never)
      const lines = linesOf([2, 1], 3)
      prisma.ingredient.findMany.mockResolvedValue(lines as never)

      await expect(findRecipesToMatch([USER, 8])).resolves.toEqual({
        ids: [2, 1],
        lines,
        partial: false,
      })
      expect(prisma.recipe.findMany).toHaveBeenCalledWith({
        where: { savedBy: { some: { id: { in: [USER, 8] } } } },
        orderBy: { id: 'desc' },
        take: 501,
        select: { id: true },
      })
      expect(prisma.ingredient.findMany).toHaveBeenCalledWith({
        where: { recipeId: { in: [2, 1] } },
        orderBy: [{ recipeId: 'desc' }, { position: 'asc' }],
        take: 5001,
        select: {
          recipeId: true,
          quantity: true,
          name: true,
          section: true,
          swaps: true,
        },
      })
    })

    it('leaves out the oldest recipe past 500, saying some were', async () => {
      prisma.recipe.findMany.mockResolvedValue(recipes(501) as never)
      prisma.ingredient.findMany.mockResolvedValue([])

      const found = await findRecipesToMatch([USER])

      expect(found.ids).toHaveLength(500)
      expect(found.ids.at(-1)).toBe(2)
      expect(found.partial).toBe(true)
      const [asked] = prisma.ingredient.findMany.mock.calls[0]
      expect(asked?.where?.recipeId).toEqual({ in: found.ids })
    })

    it('past 5,000 lines, gives only the recipes whose lines were all read, saying some weren’t', async () => {
      prisma.recipe.findMany.mockResolvedValue(recipes(30) as never)
      const whole = recipes(24, 30).map(({ id }) => id)
      // 24 recipes of 200 lines, 30 down to 7, then recipe 6's, whose 201st
      // is the 5,001st line: it may have more
      prisma.ingredient.findMany.mockResolvedValue([
        ...linesOf(whole, 200),
        ...linesOf([6], 201),
      ] as never)

      const found = await findRecipesToMatch([USER])

      expect(found.ids).toEqual(whole)
      expect(found.lines).toHaveLength(4800)
      expect(found.lines.at(-1)?.recipeId).toBe(7)
      expect(found.partial).toBe(true)
    })

    it('reads no lines when the people saved no recipes', async () => {
      prisma.recipe.findMany.mockResolvedValue([])

      await expect(findRecipesToMatch([USER])).resolves.toEqual({
        ids: [],
        lines: [],
        partial: false,
      })
      expect(prisma.ingredient.findMany).not.toHaveBeenCalled()
    })
  })
})
