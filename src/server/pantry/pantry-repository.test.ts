/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { findMealsHad } from './pantry-repository'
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
})
