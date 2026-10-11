/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import * as mealPlanService from './meal-plan-service'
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

const day = (date: string) => new Date(`${date}T00:00:00.000Z`)

const stored = (
  id: number,
  date: string,
  slot: string,
  recipeId = 1,
  cookedOn?: string,
) =>
  ({
    id,
    date: day(date),
    slot,
    recipeId,
    // eslint-disable-next-line unicorn/no-null -- what Prisma finds in an empty column
    cookedOn: cookedOn ? day(cookedOn) : null,
  }) as never

beforeEach(() => {
  mockReset(prisma)
})

describe('server/meal-plan/meal-plan-service', () => {
  describe('listPlannedMeals', () => {
    it('lists the user’s meals from a day on, as calendar days', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        stored(1, '2026-10-12', 'BREAKFAST', 3, '2026-10-12'),
        stored(2, '2026-10-12', 'DINNER', 4),
      ])

      await expect(
        mealPlanService.listPlannedMeals(USER, '2026-10-12'),
      ).resolves.toEqual([
        {
          id: 1,
          recipeId: 3,
          date: '2026-10-12',
          slot: 'breakfast',
          cookedOn: '2026-10-12',
        },
        { id: 2, recipeId: 4, date: '2026-10-12', slot: 'dinner' },
      ])
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: USER,
            date: { gte: new Date('2026-10-12T00:00:00.000Z') },
          },
          orderBy: [{ date: 'asc' }, { slot: 'asc' }, { id: 'asc' }],
        }),
      )
    })
  })

  describe('listPlannedMeals', () => {
    it('lists the meals up to a day too, past ones included', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        stored(1, '2026-10-05', 'DINNER', 3, '2026-10-05'),
        stored(2, '2026-10-08', 'LUNCH', 4),
      ])

      await expect(
        mealPlanService.listPlannedMeals(USER, '2026-10-04', '2026-10-10'),
      ).resolves.toEqual([
        {
          id: 1,
          recipeId: 3,
          date: '2026-10-05',
          slot: 'dinner',
          cookedOn: '2026-10-05',
        },
        { id: 2, recipeId: 4, date: '2026-10-08', slot: 'lunch' },
      ])
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: USER,
            date: { gte: day('2026-10-04'), lte: day('2026-10-10') },
          },
        }),
      )
    })
  })

  describe('cookedMeals', () => {
    it('lists what was cooked between two days, the latest first', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        stored(2, '2026-10-09', 'DINNER', 4, '2026-10-09'),
        stored(1, '2026-10-08', 'LUNCH', 3, '2026-10-08'),
      ])
      prisma.plannedMeal.findFirst.mockResolvedValue({ id: 9 } as never)

      await expect(
        mealPlanService.cookedMeals(USER, '2026-07-13', '2026-10-10'),
      ).resolves.toEqual({
        meals: [
          {
            id: 2,
            recipeId: 4,
            date: '2026-10-09',
            slot: 'dinner',
            cookedOn: '2026-10-09',
          },
          {
            id: 1,
            recipeId: 3,
            date: '2026-10-08',
            slot: 'lunch',
            cookedOn: '2026-10-08',
          },
        ],
        earlier: true,
      })
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: USER,
            cookedOn: { gte: day('2026-07-13'), lte: day('2026-10-10') },
          },
          orderBy: [{ cookedOn: 'desc' }, { slot: 'desc' }, { id: 'asc' }],
        }),
      )
      expect(prisma.plannedMeal.findFirst).toHaveBeenCalledWith({
        where: { userId: USER, cookedOn: { lt: day('2026-07-13') } },
        select: { id: true },
      })
    })

    it('says when nothing was cooked before', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([])
      // eslint-disable-next-line unicorn/no-null -- what Prisma finds when there's nothing
      prisma.plannedMeal.findFirst.mockResolvedValue(null)

      await expect(
        mealPlanService.cookedMeals(USER, '2026-07-13', '2026-10-10'),
      ).resolves.toEqual({ meals: [], earlier: false })
    })
  })

  describe('planMeals', () => {
    it('adds the meals, skipping ones already planned', async () => {
      prisma.recipe.findMany.mockResolvedValue([{ id: 3 }, { id: 4 }] as never)
      prisma.plannedMeal.createManyAndReturn.mockResolvedValue([
        stored(10, '2026-10-12', 'DINNER', 3),
      ])

      await expect(
        mealPlanService.planMeals(USER, [
          { recipeId: 3, date: '2026-10-12', slot: 'dinner' },
          { recipeId: 4, date: '2026-10-13', slot: 'lunch' },
          { recipeId: 3, date: '2026-10-14', slot: 'breakfast' },
        ]),
      ).resolves.toEqual([
        { id: 10, recipeId: 3, date: '2026-10-12', slot: 'dinner' },
      ])
      expect(prisma.recipe.findMany).toHaveBeenCalledWith({
        where: { id: { in: [3, 4] }, savedBy: { some: { id: USER } } },
        select: { id: true },
      })
      expect(prisma.plannedMeal.createManyAndReturn).toHaveBeenCalledWith(
        expect.objectContaining({
          skipDuplicates: true,
          data: [
            {
              userId: USER,
              recipeId: 3,
              date: new Date('2026-10-12T00:00:00.000Z'),
              slot: 'DINNER',
            },
            {
              userId: USER,
              recipeId: 4,
              date: new Date('2026-10-13T00:00:00.000Z'),
              slot: 'LUNCH',
            },
            {
              userId: USER,
              recipeId: 3,
              date: new Date('2026-10-14T00:00:00.000Z'),
              slot: 'BREAKFAST',
            },
          ],
        }),
      )
    })

    it('refuses recipes the user hasn’t saved', async () => {
      prisma.recipe.findMany.mockResolvedValue([{ id: 3 }] as never)

      await expect(
        mealPlanService.planMeals(USER, [
          { recipeId: 3, date: '2026-10-12', slot: 'dinner' },
          { recipeId: 99, date: '2026-10-13', slot: 'dinner' },
        ]),
      ).resolves.toMatchObject({ error: 'NOT_FOUND' })
      expect(prisma.plannedMeal.createManyAndReturn).not.toHaveBeenCalled()
    })
  })

  describe('removePlannedMeal', () => {
    it('only removes the user’s own meal', async () => {
      prisma.plannedMeal.deleteMany.mockResolvedValue({ count: 1 })

      await expect(mealPlanService.removePlannedMeal(USER, 5)).resolves.toBe(
        true,
      )
      expect(prisma.plannedMeal.deleteMany).toHaveBeenCalledWith({
        where: { id: 5, userId: USER },
      })
    })

    it('says when there was nothing to remove', async () => {
      prisma.plannedMeal.deleteMany.mockResolvedValue({ count: 0 })

      await expect(mealPlanService.removePlannedMeal(USER, 5)).resolves.toBe(
        false,
      )
    })
  })

  describe('setCooked', () => {
    it('marks the user’s meals cooked on the day', async () => {
      prisma.plannedMeal.updateMany.mockResolvedValue({ count: 2 })

      await expect(
        mealPlanService.setCooked(USER, [4, 5], '2026-10-12'),
      ).resolves.toBe(true)
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith({
        where: { id: { in: [4, 5] }, userId: USER },
        data: { cookedOn: day('2026-10-12') },
      })
    })

    it('puts them back on the plan', async () => {
      prisma.plannedMeal.updateMany.mockResolvedValue({ count: 1 })

      await expect(mealPlanService.setCooked(USER, [4])).resolves.toBe(true)
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith({
        where: { id: { in: [4] }, userId: USER },
        // eslint-disable-next-line unicorn/no-null -- how Prisma empties a column
        data: { cookedOn: null },
      })
    })

    it('says when none of them are on the plan', async () => {
      prisma.plannedMeal.updateMany.mockResolvedValue({ count: 0 })

      await expect(
        mealPlanService.setCooked(USER, [4], '2026-10-12'),
      ).resolves.toBe(false)
    })
  })

  describe('recentMeals', () => {
    it('lists what the user had in the eight weeks up to today', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        // Planned for days that have passed, and never marked cooked
        stored(1, '2026-10-01', 'DINNER', 3),
        stored(2, '2026-10-08', 'DINNER', 3),
        // Planned for Thursday, but cooked today
        stored(3, '2026-10-15', 'DINNER', 4, '2026-10-12'),
        // Cooked a day late
        stored(4, '2026-10-05', 'LUNCH', 3, '2026-10-09'),
      ])

      await expect(
        mealPlanService.recentMeals(USER, '2026-10-12'),
      ).resolves.toEqual([
        { recipeId: 3, lastHad: '2026-10-09', times: 3 },
        { recipeId: 4, lastHad: '2026-10-12', times: 1 },
      ])
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: USER,
            OR: [
              {
                cookedOn: { gte: day('2026-08-17'), lte: day('2026-10-12') },
              },
              {
                // eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
                cookedOn: null,
                date: { gte: day('2026-08-17'), lt: day('2026-10-12') },
              },
            ],
          },
        }),
      )
    })
  })
})
