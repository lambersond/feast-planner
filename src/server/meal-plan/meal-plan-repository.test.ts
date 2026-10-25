/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import {
  deleteUpcomingMeals,
  findUpcomingRecipeIds,
} from './meal-plan-repository'
import prismaClient from '@/lib/prisma'
import type { PrismaClient } from '@prisma/client'

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const FROM = new Date('2026-10-23T00:00:00.000Z')
// eslint-disable-next-line unicorn/no-null -- how Prisma finds meals not cooked
const NOT_COOKED = null

beforeEach(() => {
  mockReset(prisma)
})

describe('server/meal-plan/meal-plan-repository', () => {
  describe('findUpcomingRecipeIds', () => {
    it('reads each recipe of the plan’s meals still to come once, in the transaction', async () => {
      const tx = mockDeep<PrismaClient>()
      tx.plannedMeal.findMany.mockResolvedValue([
        { recipeId: 3 },
        { recipeId: 4 },
      ] as never)

      await expect(
        findUpcomingRecipeIds(
          { name: 'household', userId: 7, householdId: 40 },
          FROM,
          tx as never,
        ),
      ).resolves.toEqual([3, 4])

      expect(tx.plannedMeal.findMany).toHaveBeenCalledWith({
        where: { householdId: 40, cookedOn: NOT_COOKED, date: { gte: FROM } },
        distinct: ['recipeId'],
        select: { recipeId: true },
      })
      expect(prisma.plannedMeal.findMany).not.toHaveBeenCalled()
    })
  })

  describe('deleteUpcomingMeals', () => {
    it('deletes only the plan’s meals still to come with those recipes, keeping what was cooked', async () => {
      const tx = mockDeep<PrismaClient>()

      await deleteUpcomingMeals(
        { name: 'me', userId: 7 },
        FROM,
        [3, 4],
        tx as never,
      )

      expect(tx.plannedMeal.deleteMany).toHaveBeenCalledWith({
        where: {
          userId: 7,
          // eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
          householdId: null,
          cookedOn: NOT_COOKED,
          date: { gte: FROM },
          recipeId: { in: [3, 4] },
        },
      })
    })
  })
})
