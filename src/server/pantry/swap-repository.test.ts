/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { countSwaps, findSwaps, replaceSwaps } from './swap-repository'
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
// The person's own kitchen, and their household's
const ME: PlanScope = { name: 'me', userId: USER }
const HOME: PlanScope = {
  name: 'household',
  userId: USER,
  householdId: HOUSEHOLD,
}

beforeEach(() => {
  mockReset(prisma)
})

describe('server/pantry/swap-repository', () => {
  describe('findSwaps', () => {
    type SwapsQuery = {
      where: Record<string, unknown>
      orderBy: unknown
      take: number
      select: unknown
    }

    // The one read of the kitchen's swaps, as it was asked
    const query = () => {
      expect(prisma.personalSwap.findMany).toHaveBeenCalledTimes(1)
      const [asked] = prisma.personalSwap.findMany.mock.calls[0]
      return asked as unknown as SwapsQuery
    }

    beforeEach(() => {
      prisma.personalSwap.findMany.mockResolvedValue([])
    })

    it('reads the person’s own, on any recipe, up to the most a kitchen keeps, in the order kept', async () => {
      await findSwaps(ME)

      const { where, ...rest } = query()
      expect(Object.keys(where)).toEqual(['userId', 'householdId'])
      expect(where.userId).toBe(USER)
      expect(where.householdId).toBeNull()
      expect(rest).toEqual({
        orderBy: { id: 'asc' },
        take: 300,
        select: { recipeId: true, insteadOf: true, name: true, use: true },
      })
    })

    it('reads the household’s on these recipes', async () => {
      await findSwaps(HOME, [3, 5])

      expect(query().where).toEqual({
        householdId: HOUSEHOLD,
        recipeId: { in: [3, 5] },
      })
    })
  })

  describe('countSwaps', () => {
    it('counts the kitchen’s swaps on other recipes', async () => {
      prisma.personalSwap.count.mockResolvedValue(12)

      await expect(countSwaps(HOME, 3, prisma)).resolves.toBe(12)

      expect(prisma.personalSwap.count).toHaveBeenCalledWith({
        where: { householdId: HOUSEHOLD, recipeId: { not: 3 } },
      })
    })
  })

  describe('replaceSwaps', () => {
    it('deletes the kitchen’s swaps for the recipe, then keeps these as its own', async () => {
      await replaceSwaps(
        HOME,
        3,
        [
          {
            insteadOf: 'ground beef',
            name: 'Ground beef',
            use: 'Ground turkey',
          },
        ],
        prisma,
      )

      expect(prisma.personalSwap.deleteMany).toHaveBeenCalledWith({
        where: { householdId: HOUSEHOLD, recipeId: 3 },
      })
      expect(prisma.personalSwap.createMany).toHaveBeenCalledWith({
        data: [
          {
            householdId: HOUSEHOLD,
            recipeId: 3,
            insteadOf: 'ground beef',
            name: 'Ground beef',
            use: 'Ground turkey',
          },
        ],
      })
      expect(
        prisma.personalSwap.deleteMany.mock.invocationCallOrder[0],
      ).toBeLessThan(prisma.personalSwap.createMany.mock.invocationCallOrder[0])
    })

    it('only deletes when there are none to keep', async () => {
      await replaceSwaps(ME, 3, [], prisma)

      expect(prisma.personalSwap.deleteMany).toHaveBeenCalledTimes(1)
      expect(prisma.personalSwap.createMany).not.toHaveBeenCalled()
    })
  })
})
