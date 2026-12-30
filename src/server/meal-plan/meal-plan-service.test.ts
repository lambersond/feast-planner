/** @jest-environment node */
import { Prisma, type PrismaClient } from '@prisma/client'
import { mockDeep, mockReset } from 'jest-mock-extended'
import * as householdRepository from '../household/household-repository'
import { viewsFor } from '../pantry/swap-service'
import { recipeService } from '../recipe'
import { libraryRecipeIds, visibleRecipeIds } from '../recipe/recipe-access'
import * as mealPlanService from './meal-plan-service'
import prismaClient from '@/lib/prisma'
import type { PlanScope } from '../household/types'

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
jest.mock('../recipe/recipe-access', () => ({
  libraryRecipeIds: jest.fn(),
  visibleRecipeIds: jest.fn(),
}))
jest.mock('../household/household-repository', () => ({
  changeHousehold: jest.fn(),
  findMembership: jest.fn(),
}))
jest.mock('../recipe', () => ({ recipeService: { getRecipes: jest.fn() } }))
// What each recipe's view of the swaps holds is tested with the service
jest.mock('../pantry/swap-service', () => ({ viewsFor: jest.fn() }))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>
const visible = jest.mocked(visibleRecipeIds)
const inLibrary = jest.mocked(libraryRecipeIds)
const households = jest.mocked(householdRepository)

const USER = 7
const HOUSEHOLD = 40
// The person's own plan, and their household's
const ME: PlanScope = { name: 'me', userId: USER }
const HOME: PlanScope = {
  name: 'household',
  userId: USER,
  householdId: HOUSEHOLD,
}
// The rows on each, as Prisma finds them
// eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
const MINE = { userId: USER, householdId: null }
const OURS = { householdId: HOUSEHOLD }
// What puts meals back on the plan
// eslint-disable-next-line unicorn/no-null -- how Prisma empties a column
const NOT_COOKED = { cookedOn: null }

const PLANS = [
  ['the person’s own plan', ME, MINE],
  ['the household’s plan', HOME, OURS],
] as const

// The columns a new meal on each plan has: its owner's alone
const NEW_ON = [
  ['the person’s own plan', ME, { userId: USER }],
  ['the household’s plan', HOME, OURS],
] as const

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

// A meal as Prisma finds it once it's marked its meal's main dish
const mainDish = (meal: object) => ({ ...meal, main: true }) as never

// What a meal's fields are read with, as each change answers with them
const MEAL_FIELDS = {
  id: true,
  date: true,
  slot: true,
  recipeId: true,
  cookedOn: true,
  main: true,
}

// That each was first called after the one before it
function expectInOrder(...mocks: jest.Mock[]) {
  const order = mocks.map(mock => mock.mock.invocationCallOrder[0])
  expect(order).toEqual(order.toSorted((a, b) => a - b))
}

// A cooked meal as Prisma finds it, with its recipe's title
const cookedWith = (title: string, meal: object) =>
  ({ ...meal, recipe: { title } }) as never

// The recipes as the person can open them, by id
const opens = (...ids: number[]) =>
  jest
    .mocked(recipeService.getRecipes)
    .mockResolvedValue(ids.map(id => ({ id, title: `Recipe ${id}` })) as never)

// A dinner on the plan, with its recipes' titles: Chili marked main, then
// Cornbread, planned first, and Slaw, cooked already
const dinnerOnPlan = () =>
  prisma.plannedMeal.findMany.mockResolvedValue([
    cookedWith('Chili', mainDish(stored(12, '2026-11-25', 'DINNER', 4))),
    cookedWith('Cornbread', stored(11, '2026-11-25', 'DINNER', 3)),
    cookedWith('Slaw', stored(13, '2026-11-25', 'DINNER', 5, '2026-11-25')),
  ])

type Planned = { id: number; recipeId: number; date: string }

// Meals on the plan, with their recipes and days, as Prisma finds them
const plannedMeals = (meals: Planned[]) =>
  prisma.plannedMeal.findMany.mockResolvedValue(
    meals.map(meal => ({ ...meal, date: day(meal.date) })) as never,
  )

// The meals on the plan, by id, with their recipes, as Prisma finds them,
// all planned for the day `date`
const mealsWith = (recipes: Record<number, number>, date = '2026-10-12') =>
  plannedMeals(
    Object.entries(recipes).map(([id, recipeId]) => ({
      id: Number(id),
      recipeId,
      date,
    })),
  )

// Monday's dinner, not cooked, as Prisma finds it to make its main dish
const notCooked = (recipeId = 3) =>
  prisma.plannedMeal.findFirst.mockResolvedValue({
    id: 5,
    recipeId,
    date: day('2026-10-12'),
    slot: 'DINNER',
  } as never)

// Monday's dinner, a dish of a meal that's over and was never cooked
const missed = () => mealsWith({ 5: 3 }, '2026-10-12')

// What the database throws when the plan has a recipe for a meal already
const clash = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '6.19.3',
  })

// What changes to the household run in, one at a time, in place of the
// database these tests mock
function inTurn() {
  const tx = mockDeep<PrismaClient>()
  households.changeHousehold.mockImplementation(async (_id, change) =>
    change(tx as never),
  )
  return tx
}

// In the household when the request came, and in `now` once it's their
// turn to change the plan
const inTurnIn = (now?: { householdId: number }) =>
  households.findMembership.mockImplementation(async (_userId, db) =>
    db === undefined ? { householdId: HOUSEHOLD } : now,
  )

beforeEach(() => {
  mockReset(prisma)
  // In the household, whose changes these tests run through the database
  households.findMembership.mockResolvedValue({ householdId: HOUSEHOLD })
  households.changeHousehold.mockImplementation(async (_id, change) =>
    change(prisma as never),
  )
  jest.mocked(viewsFor).mockResolvedValue(new Map())
})

describe('server/meal-plan/meal-plan-service', () => {
  describe('listPlannedMeals', () => {
    it('lists the plan’s meals from a day on, as calendar days, each meal’s main dish first', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        stored(1, '2026-10-12', 'BREAKFAST', 3, '2026-10-12'),
        mainDish(stored(4, '2026-10-12', 'DINNER', 5)),
        stored(2, '2026-10-12', 'DINNER', 4),
      ])

      await expect(
        mealPlanService.listPlannedMeals(ME, '2026-10-12'),
      ).resolves.toEqual([
        {
          id: 1,
          recipeId: 3,
          date: '2026-10-12',
          slot: 'breakfast',
          cookedOn: '2026-10-12',
        },
        { id: 4, recipeId: 5, date: '2026-10-12', slot: 'dinner', main: true },
        { id: 2, recipeId: 4, date: '2026-10-12', slot: 'dinner' },
      ])
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            ...MINE,
            date: { gte: new Date('2026-10-12T00:00:00.000Z') },
          },
          // A meal's dishes come main first, then as they were planned
          orderBy: [
            { date: 'asc' },
            { slot: 'asc' },
            { main: 'desc' },
            { id: 'asc' },
          ],
        }),
      )
    })

    it('lists the household’s meals for its plan, and nobody’s own', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([])

      await mealPlanService.listPlannedMeals(HOME, '2026-10-12')

      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ...OURS, date: { gte: day('2026-10-12') } },
        }),
      )
    })

    it('lists the meals up to a day too, past ones included', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        stored(1, '2026-10-05', 'DINNER', 3, '2026-10-05'),
        stored(2, '2026-10-08', 'LUNCH', 4),
      ])

      await expect(
        mealPlanService.listPlannedMeals(ME, '2026-10-04', '2026-10-10'),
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
            ...MINE,
            date: { gte: day('2026-10-04'), lte: day('2026-10-10') },
          },
        }),
      )
    })
  })

  describe('getMeal', () => {
    const TUESDAY = { date: '2026-11-25', slot: 'dinner' } as const

    it('gives the household’s meal, cooked dishes too, main first, each with its recipe’s title and recipe, read at once', async () => {
      dinnerOnPlan()
      opens(3, 4, 5)

      const meal = await mealPlanService.getMeal(USER, undefined, TUESDAY)

      expect(meal).toEqual({
        scope: 'household',
        justYou: false,
        dishes: [
          expect.objectContaining({ id: 12, main: true, title: 'Chili' }),
          expect.objectContaining({ id: 11, title: 'Cornbread' }),
          expect.objectContaining({ id: 13, cookedOn: '2026-11-25' }),
        ],
      })
      expect(meal?.dishes[0]).toEqual({
        id: 12,
        recipeId: 4,
        date: '2026-11-25',
        slot: 'dinner',
        main: true,
        title: 'Chili',
        recipe: { id: 4, title: 'Recipe 4' },
      })
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          // The meal on the plan, cooked or not
          where: { ...OURS, date: day('2026-11-25'), slot: 'DINNER' },
          orderBy: [{ main: 'desc' }, { id: 'asc' }],
          select: expect.objectContaining({
            recipe: { select: { title: true } },
          }),
        }),
      )
      // One read of every dish's recipe, as the person can open it
      expect(recipeService.getRecipes).toHaveBeenCalledTimes(1)
      expect(recipeService.getRecipes).toHaveBeenCalledWith([4, 3, 5], USER)
    })

    it('gives a dish whose recipe the person can’t open by its title alone', async () => {
      dinnerOnPlan()
      opens(4, 5)

      const meal = await mealPlanService.getMeal(USER, undefined, TUESDAY)

      expect(meal?.dishes[1]).toEqual({
        id: 11,
        recipeId: 3,
        date: '2026-11-25',
        slot: 'dinner',
        title: 'Cornbread',
      })
    })

    it.each([
      ['asked for while in a household, as theirs alone', 'me', true],
      [
        'for someone in no household, whose plan is theirs anyway',
        undefined,
        false,
      ],
    ] as const)('gives the person’s own plan %s', async (_, asked, justYou) => {
      if (!asked) {
        households.findMembership.mockResolvedValue(undefined as never)
      }
      dinnerOnPlan()
      opens(3, 4, 5)

      const meal = await mealPlanService.getMeal(USER, asked, TUESDAY)

      expect(meal).toMatchObject({ scope: 'me', justYou })
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ...MINE, date: day('2026-11-25'), slot: 'DINNER' },
        }),
      )
    })

    it('gives each dish the swaps kept for it from one read, the household’s on the person’s own plan, reading their membership once', async () => {
      dinnerOnPlan()
      opens(3, 4)
      const view = { household: true, needs: [], byLine: [], gone: [] }
      jest.mocked(viewsFor).mockResolvedValue(new Map([[4, view]]))

      const meal = await mealPlanService.getMeal(USER, 'me', TUESDAY)

      expect(viewsFor).toHaveBeenCalledTimes(1)
      expect(viewsFor).toHaveBeenCalledWith(HOME, [
        { id: 3, title: 'Recipe 3' },
        { id: 4, title: 'Recipe 4' },
      ])
      // Only for whether the plan is theirs alone
      expect(households.findMembership).toHaveBeenCalledTimes(1)
      expect(meal?.dishes.map(dish => dish.yourSwaps)).toEqual([
        view,
        undefined,
        undefined,
      ])
    })

    it('gives nothing, reading no recipes, when nothing’s planned for the meal', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([])

      await expect(
        mealPlanService.getMeal(USER, undefined, TUESDAY),
      ).resolves.toBeUndefined()
      expect(recipeService.getRecipes).not.toHaveBeenCalled()
    })
  })

  describe('cookedMeals', () => {
    it('lists what was cooked between two days, the latest first, by name', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([
        cookedWith('Chili', stored(2, '2026-10-09', 'DINNER', 4, '2026-10-09')),
        cookedWith('Tacos', stored(1, '2026-10-08', 'LUNCH', 3, '2026-10-08')),
      ])
      prisma.plannedMeal.findFirst.mockResolvedValue({ id: 9 } as never)

      await expect(
        mealPlanService.cookedMeals(ME, '2026-07-13', '2026-10-10'),
      ).resolves.toEqual({
        meals: [
          {
            id: 2,
            recipeId: 4,
            date: '2026-10-09',
            slot: 'dinner',
            cookedOn: '2026-10-09',
            title: 'Chili',
          },
          {
            id: 1,
            recipeId: 3,
            date: '2026-10-08',
            slot: 'lunch',
            cookedOn: '2026-10-08',
            title: 'Tacos',
          },
        ],
        earlier: true,
      })
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            ...MINE,
            cookedOn: { gte: day('2026-07-13'), lte: day('2026-10-10') },
          },
          orderBy: [
            { cookedOn: 'desc' },
            { slot: 'desc' },
            { main: 'desc' },
            { id: 'asc' },
          ],
          // Its recipe's title, which stays in history once it's out of sight
          select: expect.objectContaining({
            recipe: { select: { title: true } },
          }),
        }),
      )
      expect(prisma.plannedMeal.findFirst).toHaveBeenCalledWith({
        where: { ...MINE, cookedOn: { lt: day('2026-07-13') } },
        select: { id: true },
      })
    })

    it('lists and looks back on what the household cooked for its plan', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([])
      // eslint-disable-next-line unicorn/no-null -- what Prisma finds when there's nothing
      prisma.plannedMeal.findFirst.mockResolvedValue(null)

      await mealPlanService.cookedMeals(HOME, '2026-07-13', '2026-10-10')

      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            ...OURS,
            cookedOn: { gte: day('2026-07-13'), lte: day('2026-10-10') },
          },
        }),
      )
      expect(prisma.plannedMeal.findFirst).toHaveBeenCalledWith({
        where: { ...OURS, cookedOn: { lt: day('2026-07-13') } },
        select: { id: true },
      })
    })

    it('says when nothing was cooked before', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([])
      // eslint-disable-next-line unicorn/no-null -- what Prisma finds when there's nothing
      prisma.plannedMeal.findFirst.mockResolvedValue(null)

      await expect(
        mealPlanService.cookedMeals(ME, '2026-07-13', '2026-10-10'),
      ).resolves.toEqual({ meals: [], earlier: false })
    })
  })

  describe('planMeals', () => {
    it.each(NEW_ON)(
      'adds the meals to %s, skipping ones already planned',
      async (_, scope, owner) => {
        visible.mockResolvedValue(new Set([3, 4]))
        prisma.plannedMeal.createManyAndReturn.mockResolvedValue([
          stored(10, '2026-10-12', 'DINNER', 3),
        ])

        await expect(
          mealPlanService.planMeals(scope, [
            { recipeId: 3, date: '2026-10-12', slot: 'dinner' },
            { recipeId: 4, date: '2026-10-13', slot: 'lunch' },
            { recipeId: 3, date: '2026-10-14', slot: 'breakfast' },
          ]),
        ).resolves.toEqual([
          { id: 10, recipeId: 3, date: '2026-10-12', slot: 'dinner' },
        ])
        // Whoever's plan it is, it's the person adding who must see them
        expect(visible).toHaveBeenCalledWith(USER, [3, 4], prisma)
        expect(prisma.plannedMeal.createManyAndReturn).toHaveBeenCalledWith(
          expect.objectContaining({
            skipDuplicates: true,
            data: [
              {
                ...owner,
                recipeId: 3,
                date: new Date('2026-10-12T00:00:00.000Z'),
                slot: 'DINNER',
              },
              {
                ...owner,
                recipeId: 4,
                date: new Date('2026-10-13T00:00:00.000Z'),
                slot: 'LUNCH',
              },
              {
                ...owner,
                recipeId: 3,
                date: new Date('2026-10-14T00:00:00.000Z'),
                slot: 'BREAKFAST',
              },
            ],
          }),
        )
      },
    )

    it.each(PLANS)(
      'refuses recipes the person can’t see, on %s',
      async (_, scope) => {
        visible.mockResolvedValue(new Set([3]))

        await expect(
          mealPlanService.planMeals(scope, [
            { recipeId: 3, date: '2026-10-12', slot: 'dinner' },
            { recipeId: 99, date: '2026-10-13', slot: 'dinner' },
          ]),
        ).resolves.toEqual({
          error: 'NOT_FOUND',
          message: 'Some of those recipes aren’t in your recipes anymore.',
        })
        expect(prisma.plannedMeal.createManyAndReturn).not.toHaveBeenCalled()
      },
    )
    it('checks and adds them in turn with changes to the household, on both plans', async () => {
      for (const scope of [HOME, ME]) {
        const tx = inTurn()
        visible.mockResolvedValue(new Set([3]))
        tx.plannedMeal.createManyAndReturn.mockResolvedValue([
          stored(10, '2026-10-12', 'DINNER', 3),
        ])

        await expect(
          mealPlanService.planMeals(scope, [
            { recipeId: 3, date: '2026-10-12', slot: 'dinner' },
          ]),
        ).resolves.toEqual([
          { id: 10, recipeId: 3, date: '2026-10-12', slot: 'dinner' },
        ])

        // A member leaving takes their recipes off the plans in this same
        // turn, so what's seen can't change before the meals are added
        expect(households.changeHousehold).toHaveBeenLastCalledWith(
          HOUSEHOLD,
          expect.any(Function),
        )
        expect(households.findMembership).toHaveBeenLastCalledWith(USER, tx)
        expect(visible).toHaveBeenLastCalledWith(USER, [3], tx)
        expect(tx.plannedMeal.createManyAndReturn).toHaveBeenCalled()
      }
      expect(prisma.plannedMeal.createManyAndReturn).not.toHaveBeenCalled()
    })

    it('adds nothing to the household’s plan once they’ve left it, or to theirs once they’ve joined another', async () => {
      for (const [scope, now] of [
        [HOME, undefined],
        [HOME, { householdId: 41 }],
        [ME, { householdId: 41 }],
      ] as const) {
        const tx = inTurn()
        inTurnIn(now)
        visible.mockResolvedValue(new Set([3]))

        await expect(
          mealPlanService.planMeals(scope, [
            { recipeId: 3, date: '2026-10-12', slot: 'dinner' },
          ]),
        ).resolves.toEqual({
          error: 'NOT_FOUND',
          message: 'Your household changed just then. Try again.',
        })
        expect(tx.plannedMeal.createManyAndReturn).not.toHaveBeenCalled()
      }
    })

    it('adds to their own plan once they’ve left the household meanwhile', async () => {
      const tx = inTurn()
      inTurnIn()
      visible.mockResolvedValue(new Set([3]))
      tx.plannedMeal.createManyAndReturn.mockResolvedValue([])

      await expect(
        mealPlanService.planMeals(ME, [
          { recipeId: 3, date: '2026-10-12', slot: 'dinner' },
        ]),
      ).resolves.toEqual([])
      expect(tx.plannedMeal.createManyAndReturn).toHaveBeenCalled()
    })

    it('checks and adds to their own plan in a transaction as they are out of a household', async () => {
      households.findMembership.mockResolvedValue(undefined as never)
      const tx = mockDeep<PrismaClient>()
      prisma.$transaction.mockImplementation((async (
        change: (db: typeof tx) => unknown,
      ) => change(tx)) as never)
      visible.mockResolvedValue(new Set([3]))
      tx.plannedMeal.createManyAndReturn.mockResolvedValue([])

      await expect(
        mealPlanService.planMeals(ME, [
          { recipeId: 3, date: '2026-10-12', slot: 'dinner' },
        ]),
      ).resolves.toEqual([])

      expect(households.changeHousehold).not.toHaveBeenCalled()
      expect(visible).toHaveBeenCalledWith(USER, [3], tx)
      expect(tx.plannedMeal.createManyAndReturn).toHaveBeenCalled()
      expect(prisma.plannedMeal.createManyAndReturn).not.toHaveBeenCalled()
      // In turn with their other changes to it, by their own lock
      const [sql, ...values] = tx.$executeRaw.mock.calls[0] as [
        TemplateStringsArray,
        ...unknown[],
      ]
      expect(sql.join('?')).toBe('SELECT pg_advisory_xact_lock(?::int, ?::int)')
      expect(values).toEqual([expect.any(Number), USER])
      expectInOrder(tx.$executeRaw, visible)
    })

    it('puts a dish back as its meal’s main dish, as Undo does, once it’s added as a side', async () => {
      visible.mockResolvedValue(new Set([3, 4]))
      prisma.plannedMeal.createManyAndReturn.mockResolvedValue([
        stored(10, '2026-10-12', 'DINNER', 3),
        stored(11, '2026-10-13', 'DINNER', 4),
      ])
      prisma.plannedMeal.updateManyAndReturn.mockResolvedValue([
        mainDish(stored(10, '2026-10-12', 'DINNER', 3)),
      ])

      await expect(
        mealPlanService.planMeals(HOME, [
          { recipeId: 3, date: '2026-10-12', slot: 'dinner', main: true },
          { recipeId: 4, date: '2026-10-13', slot: 'dinner' },
        ]),
      ).resolves.toEqual([
        { id: 10, recipeId: 3, date: '2026-10-12', slot: 'dinner', main: true },
        { id: 11, recipeId: 4, date: '2026-10-13', slot: 'dinner' },
      ])
      // Each added as a side
      expect(prisma.plannedMeal.createManyAndReturn).toHaveBeenCalledWith(
        expect.objectContaining({
          data: [
            { ...OURS, recipeId: 3, date: day('2026-10-12'), slot: 'DINNER' },
            { ...OURS, recipeId: 4, date: day('2026-10-13'), slot: 'DINNER' },
          ],
        }),
      )
      // Only the dish asked for is made the main one, as makeMainDish does
      expect(prisma.plannedMeal.updateManyAndReturn).toHaveBeenCalledTimes(1)
      expect(prisma.plannedMeal.updateManyAndReturn).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 10, ...OURS, ...NOT_COOKED },
          data: { main: true },
        }),
      )
    })

    it('leaves the main dish as it is when the dish put back was on the plan already', async () => {
      visible.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.createManyAndReturn.mockResolvedValue([])

      await expect(
        mealPlanService.planMeals(HOME, [
          { recipeId: 3, date: '2026-10-12', slot: 'dinner', main: true },
        ]),
      ).resolves.toEqual([])
      expect(prisma.plannedMeal.updateMany).not.toHaveBeenCalled()
      expect(prisma.plannedMeal.updateManyAndReturn).not.toHaveBeenCalled()
    })
  })

  describe('removePlannedMeal', () => {
    it.each(PLANS)('only removes a meal on %s', async (_, scope, owner) => {
      prisma.plannedMeal.deleteMany.mockResolvedValue({ count: 1 })

      await expect(mealPlanService.removePlannedMeal(scope, 5)).resolves.toBe(
        true,
      )
      expect(prisma.plannedMeal.deleteMany).toHaveBeenCalledWith({
        where: { id: 5, ...owner },
      })
    })

    // On another plan, as another person's or household's, or gone already
    it('says when there was nothing to remove', async () => {
      prisma.plannedMeal.deleteMany.mockResolvedValue({ count: 0 })

      await expect(mealPlanService.removePlannedMeal(ME, 5)).resolves.toBe(
        false,
      )
    })
  })

  describe('moveMeal', () => {
    const FRIDAY_LUNCH = { date: '2026-10-16', slot: 'lunch' } as const
    it.each(PLANS)(
      'moves a dish on %s to another meal in place, as the same meal',
      async (_, scope, owner) => {
        missed()
        visible.mockResolvedValue(new Set([3]))
        prisma.plannedMeal.updateManyAndReturn.mockResolvedValue([
          stored(5, '2026-10-16', 'LUNCH', 3),
        ])

        await expect(
          mealPlanService.moveMeal(scope, 5, FRIDAY_LUNCH),
        ).resolves.toEqual({
          id: 5,
          recipeId: 3,
          date: '2026-10-16',
          slot: 'lunch',
        })
        // Only its day and meal change, and only while it isn't cooked. It
        // joins that meal as a side, so the meal keeps its main dish
        expect(prisma.plannedMeal.updateManyAndReturn).toHaveBeenCalledWith({
          where: { id: 5, ...owner, ...NOT_COOKED },
          data: { date: day('2026-10-16'), slot: 'LUNCH', main: false },
          select: MEAL_FIELDS,
        })
        expect(prisma.plannedMeal.updateMany).not.toHaveBeenCalled()
        expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith({
          where: { id: { in: [5] }, ...owner },
          select: { id: true, recipeId: true, date: true },
        })
        expect(visible).toHaveBeenCalledWith(USER, [3], prisma)
        expect(prisma.plannedMeal.createManyAndReturn).not.toHaveBeenCalled()
        expect(prisma.plannedMeal.deleteMany).not.toHaveBeenCalled()
      },
    )

    it.each(PLANS)(
      'marks the main dish of the meal it joins on %s, the one planned first, so it stays a side though planned before it',
      async (_, scope, owner) => {
        missed()
        visible.mockResolvedValue(new Set([3]))
        prisma.plannedMeal.updateManyAndReturn.mockResolvedValue([
          stored(5, '2026-10-16', 'LUNCH', 3),
        ])
        prisma.plannedMeal.findFirst.mockResolvedValue({
          id: 8,
          main: false,
        } as never)

        await mealPlanService.moveMeal(scope, 5, FRIDAY_LUNCH)

        expect(prisma.plannedMeal.findFirst).toHaveBeenCalledWith({
          where: {
            ...owner,
            date: day('2026-10-16'),
            slot: 'LUNCH',
            id: { not: 5 },
          },
          orderBy: [{ main: 'desc' }, { id: 'asc' }],
          select: { id: true, main: true },
        })
        expect(prisma.plannedMeal.update).toHaveBeenCalledWith({
          where: { id: 8 },
          data: { main: true },
        })
      },
    )

    it.each([
      ['its main dish marked', { id: 8, main: true }],
      ['no other dish', undefined],
    ])('marks nothing on the meal it joins with %s', async (_, first) => {
      missed()
      visible.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateManyAndReturn.mockResolvedValue([
        stored(5, '2026-10-16', 'LUNCH', 3),
      ])
      prisma.plannedMeal.findFirst.mockResolvedValue(first as never)

      await mealPlanService.moveMeal(HOME, 5, FRIDAY_LUNCH)

      expect(prisma.plannedMeal.update).not.toHaveBeenCalled()
    })

    it('moves a dish back to a day gone, as Undo does', async () => {
      mealsWith({ 5: 3 }, '2026-10-16')
      visible.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateManyAndReturn.mockResolvedValue([
        stored(5, '2026-10-12', 'DINNER', 3),
      ])

      await expect(
        mealPlanService.moveMeal(ME, 5, { date: '2026-10-12', slot: 'dinner' }),
      ).resolves.toEqual({
        id: 5,
        recipeId: 3,
        date: '2026-10-12',
        slot: 'dinner',
      })
    })

    it('moves the main dish back as its meal’s main, as Undo does, once it’s moved as a side', async () => {
      mealsWith({ 5: 3 }, '2026-10-16')
      visible.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateManyAndReturn
        .mockResolvedValueOnce([stored(5, '2026-10-12', 'DINNER', 3)])
        .mockResolvedValueOnce([mainDish(stored(5, '2026-10-12', 'DINNER', 3))])

      await expect(
        mealPlanService.moveMeal(HOME, 5, {
          date: '2026-10-12',
          slot: 'dinner',
          main: true,
        }),
      ).resolves.toEqual({
        id: 5,
        recipeId: 3,
        date: '2026-10-12',
        slot: 'dinner',
        main: true,
      })
      const update = prisma.plannedMeal.updateManyAndReturn
      expect(update).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          data: { date: day('2026-10-12'), slot: 'DINNER', main: false },
        }),
      )
      // Then made the main one of the meal it's in now, as makeMainDish does
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            date: day('2026-10-12'),
            slot: 'DINNER',
          }),
        }),
      )
      expect(update).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ data: { main: true } }),
      )
    })

    it('makes nothing the main dish when there was no meal to move', async () => {
      mealsWith({ 5: 3 })
      visible.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateManyAndReturn.mockResolvedValue([])

      await expect(
        mealPlanService.moveMeal(HOME, 5, { ...FRIDAY_LUNCH, main: true }),
      ).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That meal isn’t on your plan.',
      })
      expect(prisma.plannedMeal.updateMany).not.toHaveBeenCalled()
      expect(prisma.plannedMeal.updateManyAndReturn).toHaveBeenCalledTimes(1)
    })

    it.each([
      ['isn’t on the plan', {}],
      ['was cooked', { 5: 3 }],
    ])('says the meal isn’t on the plan when it %s', async (_, recipes) => {
      mealsWith(recipes)
      visible.mockResolvedValue(new Set([3]))
      // Moving finds no meal that isn't cooked
      prisma.plannedMeal.updateManyAndReturn.mockResolvedValue([])

      await expect(
        mealPlanService.moveMeal(HOME, 5, FRIDAY_LUNCH),
      ).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That meal isn’t on your plan.',
      })
    })

    it('moves no meal whose recipe the person can’t see', async () => {
      // As one a member took with them as they left, kept on a day gone
      mealsWith({ 5: 20 })
      visible.mockResolvedValue(new Set())

      await expect(
        mealPlanService.moveMeal(HOME, 5, FRIDAY_LUNCH),
      ).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That meal isn’t on your plan.',
      })
      expect(prisma.plannedMeal.updateManyAndReturn).not.toHaveBeenCalled()
    })

    it('says when the plan has its recipe for that meal already', async () => {
      missed()
      visible.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateManyAndReturn.mockRejectedValue(clash())

      await expect(
        mealPlanService.moveMeal(HOME, 5, FRIDAY_LUNCH),
      ).resolves.toEqual({
        error: 'ALREADY_PLANNED',
        message: 'It’s planned for that meal already.',
      })
    })

    it('lets other failures through', async () => {
      missed()
      visible.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateManyAndReturn.mockRejectedValue(
        new Error('Gone away'),
      )

      await expect(
        mealPlanService.moveMeal(HOME, 5, FRIDAY_LUNCH),
      ).rejects.toThrow('Gone away')
    })

    it('checks and moves it in turn with changes to the household', async () => {
      const tx = inTurn()
      tx.plannedMeal.findMany.mockResolvedValue([
        { id: 5, recipeId: 3, date: day('2026-10-12') },
      ] as never)
      tx.plannedMeal.updateManyAndReturn.mockResolvedValue([
        stored(5, '2026-10-16', 'LUNCH', 3),
      ])
      visible.mockResolvedValue(new Set([3]))

      await expect(
        mealPlanService.moveMeal(HOME, 5, FRIDAY_LUNCH),
      ).resolves.toMatchObject({ id: 5 })

      expect(households.changeHousehold).toHaveBeenCalledWith(
        HOUSEHOLD,
        expect.any(Function),
      )
      expect(visible).toHaveBeenCalledWith(USER, [3], tx)
      expect(prisma.plannedMeal.updateManyAndReturn).not.toHaveBeenCalled()
    })

    it('moves nothing on the household’s plan once they’ve left it', async () => {
      const tx = inTurn()
      inTurnIn()

      await expect(
        mealPlanService.moveMeal(HOME, 5, FRIDAY_LUNCH),
      ).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'Your household changed just then. Try again.',
      })
      expect(tx.plannedMeal.updateManyAndReturn).not.toHaveBeenCalled()
    })
  })

  describe('makeMainDish', () => {
    it.each(PLANS)(
      'makes a dish on %s its meal’s main dish, and the one marked before it not, first',
      async (_, scope, owner) => {
        notCooked()
        visible.mockResolvedValue(new Set([3]))
        prisma.plannedMeal.updateManyAndReturn.mockResolvedValue([
          mainDish(stored(5, '2026-10-12', 'DINNER', 3)),
        ])

        await expect(mealPlanService.makeMainDish(scope, 5)).resolves.toEqual({
          id: 5,
          recipeId: 3,
          date: '2026-10-12',
          slot: 'dinner',
          main: true,
        })
        // Only a dish on this plan that isn't cooked
        expect(prisma.plannedMeal.findFirst).toHaveBeenCalledWith({
          where: { id: 5, ...owner, ...NOT_COOKED },
          select: { id: true, recipeId: true, date: true, slot: true },
        })
        expect(visible).toHaveBeenCalledWith(USER, [3], prisma)
        // The plan's other dishes of that meal, cooked ones too, as the
        // database allows one marked a meal
        expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith({
          where: {
            ...owner,
            date: day('2026-10-12'),
            slot: 'DINNER',
            main: true,
            id: { not: 5 },
          },
          data: { main: false },
        })
        expect(prisma.plannedMeal.updateManyAndReturn).toHaveBeenCalledWith({
          where: { id: 5, ...owner, ...NOT_COOKED },
          data: { main: true },
          select: MEAL_FIELDS,
        })
        expectInOrder(
          prisma.plannedMeal.updateMany,
          prisma.plannedMeal.updateManyAndReturn,
        )
      },
    )

    it('checks and changes it in one transaction, in turn with changes to the household', async () => {
      const tx = inTurn()
      tx.plannedMeal.findFirst.mockResolvedValue({
        id: 5,
        recipeId: 3,
        date: day('2026-10-12'),
        slot: 'DINNER',
      } as never)
      tx.plannedMeal.updateManyAndReturn.mockResolvedValue([
        mainDish(stored(5, '2026-10-12', 'DINNER', 3)),
      ])
      visible.mockResolvedValue(new Set([3]))

      await expect(
        mealPlanService.makeMainDish(HOME, 5),
      ).resolves.toMatchObject({ id: 5, main: true })

      expect(households.changeHousehold).toHaveBeenCalledWith(
        HOUSEHOLD,
        expect.any(Function),
      )
      expect(visible).toHaveBeenCalledWith(USER, [3], tx)
      expect(tx.plannedMeal.updateMany).toHaveBeenCalled()
      expect(prisma.plannedMeal.updateMany).not.toHaveBeenCalled()
      expect(prisma.plannedMeal.updateManyAndReturn).not.toHaveBeenCalled()
    })

    it('changes nothing when the dish isn’t on the plan, or was cooked', async () => {
      prisma.plannedMeal.findFirst.mockResolvedValue(undefined as never)

      await expect(mealPlanService.makeMainDish(HOME, 5)).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That meal isn’t on your plan.',
      })
      expect(prisma.plannedMeal.updateMany).not.toHaveBeenCalled()
      expect(prisma.plannedMeal.updateManyAndReturn).not.toHaveBeenCalled()
    })

    it('changes nothing for a dish whose recipe the person can’t see', async () => {
      // As one a member took with them as they left
      notCooked(20)
      visible.mockResolvedValue(new Set())

      await expect(mealPlanService.makeMainDish(HOME, 5)).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That meal isn’t on your plan.',
      })
      expect(prisma.plannedMeal.updateMany).not.toHaveBeenCalled()
      expect(prisma.plannedMeal.updateManyAndReturn).not.toHaveBeenCalled()
    })

    it('undoes it, saying the dish isn’t on the plan, when it went just then', async () => {
      let undone = false
      households.changeHousehold.mockImplementation(async (_id, change) =>
        change(prisma as never).catch((error: unknown) => {
          undone = true
          throw error
        }),
      )
      notCooked()
      visible.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateManyAndReturn.mockResolvedValue([])

      await expect(mealPlanService.makeMainDish(HOME, 5)).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'That meal isn’t on your plan.',
      })
      // Failing out of its transaction, so the dish marked main before keeps
      // its mark
      expect(undone).toBe(true)
    })

    it('changes nothing on the household’s plan once they’ve left it', async () => {
      const tx = inTurn()
      inTurnIn()

      await expect(mealPlanService.makeMainDish(HOME, 5)).resolves.toEqual({
        error: 'NOT_FOUND',
        message: 'Your household changed just then. Try again.',
      })
      expect(tx.plannedMeal.findFirst).not.toHaveBeenCalled()
      expect(tx.plannedMeal.updateMany).not.toHaveBeenCalled()
    })
  })

  describe('setCooked', () => {
    it.each(PLANS)(
      'marks meals on %s cooked on the day',
      async (_, scope, owner) => {
        mealsWith({ 4: 3, 5: 6 })
        inLibrary.mockResolvedValue(new Set([3, 6]))
        prisma.plannedMeal.updateMany.mockResolvedValue({ count: 2 })

        await expect(
          mealPlanService.setCooked(scope, [4, 5], '2026-10-12'),
        ).resolves.toBe(true)
        expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith({
          where: { id: { in: [4, 5] }, ...owner },
          select: { id: true, recipeId: true, date: true },
        })
        expect(inLibrary).toHaveBeenCalledWith(USER, [3, 6], prisma)
        expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith({
          where: { id: { in: [4, 5] }, ...owner },
          data: { cookedOn: day('2026-10-12') },
        })
      },
    )

    it.each(PLANS)(
      'marks a meal of a day that’s passed, on %s, cooked on the day it was planned',
      async (_, scope, owner) => {
        // Tuesday's dinner, marked on Friday
        plannedMeals([{ id: 4, recipeId: 3, date: '2026-10-06' }])
        inLibrary.mockResolvedValue(new Set([3]))
        prisma.plannedMeal.updateMany.mockResolvedValue({ count: 1 })

        await expect(
          mealPlanService.setCooked(scope, [4], '2026-10-09'),
        ).resolves.toBe(true)
        expect(prisma.plannedMeal.updateMany).toHaveBeenCalledTimes(1)
        expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith({
          where: { id: { in: [4] }, ...owner },
          data: { cookedOn: day('2026-10-06') },
        })
      },
    )

    it('marks today’s meals, and ones cooked ahead of their day, cooked today', async () => {
      plannedMeals([
        { id: 4, recipeId: 3, date: '2026-10-12' },
        { id: 5, recipeId: 3, date: '2026-10-14' },
      ])
      inLibrary.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateMany.mockResolvedValue({ count: 2 })

      await expect(
        mealPlanService.setCooked(HOME, [4, 5], '2026-10-12'),
      ).resolves.toBe(true)
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledTimes(1)
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith({
        where: { id: { in: [4, 5] }, ...OURS },
        data: { cookedOn: day('2026-10-12') },
      })
    })

    it('marks meals of several days cooked each on its own day, in one turn', async () => {
      const tx = inTurn()
      tx.plannedMeal.findMany.mockResolvedValue([
        { id: 4, recipeId: 3, date: day('2026-10-09') },
        { id: 5, recipeId: 3, date: day('2026-10-12') },
        { id: 6, recipeId: 3, date: day('2026-10-10') },
        { id: 7, recipeId: 6, date: day('2026-10-09') },
        { id: 8, recipeId: 6, date: day('2026-10-15') },
      ] as never)
      tx.plannedMeal.updateMany.mockResolvedValue({ count: 1 })
      inLibrary.mockResolvedValue(new Set([3, 6]))

      await expect(
        mealPlanService.setCooked(ME, [4, 5, 6, 7, 8], '2026-10-12'),
      ).resolves.toBe(true)

      const changes = tx.plannedMeal.updateMany.mock.calls.map(([change]) => [
        change.where,
        change.data,
      ])
      expect(changes).toEqual([
        [{ id: { in: [4, 7] }, ...MINE }, { cookedOn: day('2026-10-09') }],
        [{ id: { in: [5, 8] }, ...MINE }, { cookedOn: day('2026-10-12') }],
        [{ id: { in: [6] }, ...MINE }, { cookedOn: day('2026-10-10') }],
      ])
      expect(prisma.plannedMeal.updateMany).not.toHaveBeenCalled()
    })

    it('leaves out of each day’s change the meals whose recipes the plan’s people don’t have', async () => {
      plannedMeals([
        { id: 4, recipeId: 3, date: '2026-10-09' },
        { id: 5, recipeId: 20, date: '2026-10-09' },
        { id: 6, recipeId: 20, date: '2026-10-12' },
      ])
      inLibrary.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateMany.mockResolvedValue({ count: 1 })

      await expect(
        mealPlanService.setCooked(HOME, [4, 5, 6], '2026-10-12'),
      ).resolves.toBe(true)
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledTimes(1)
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith({
        where: { id: { in: [4] }, ...OURS },
        data: { cookedOn: day('2026-10-09') },
      })
    })

    it('says whether any of the days’ meals were still on the plan', async () => {
      plannedMeals([
        { id: 4, recipeId: 3, date: '2026-10-09' },
        { id: 5, recipeId: 3, date: '2026-10-12' },
      ])
      inLibrary.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateMany.mockResolvedValue({ count: 0 })

      await expect(
        mealPlanService.setCooked(ME, [4, 5], '2026-10-12'),
      ).resolves.toBe(false)

      prisma.plannedMeal.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 1 })
      await expect(
        mealPlanService.setCooked(ME, [4, 5], '2026-10-12'),
      ).resolves.toBe(true)
    })

    it('puts meals of any day back on the plan at once', async () => {
      plannedMeals([
        { id: 4, recipeId: 3, date: '2026-10-06' },
        { id: 5, recipeId: 3, date: '2026-10-12' },
      ])
      inLibrary.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateMany.mockResolvedValue({ count: 2 })

      await expect(mealPlanService.setCooked(ME, [4, 5])).resolves.toBe(true)
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledTimes(1)
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith({
        where: { id: { in: [4, 5] }, ...MINE },
        data: NOT_COOKED,
      })
    })

    it('puts them back on the plan', async () => {
      mealsWith({ 4: 3 })
      inLibrary.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateMany.mockResolvedValue({ count: 1 })

      await expect(mealPlanService.setCooked(HOME, [4])).resolves.toBe(true)
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith({
        where: { id: { in: [4] }, ...OURS },
        data: NOT_COOKED,
      })
    })

    it.each(PLANS)(
      'leaves cooked, on %s, a meal whose recipe nobody on it has now',
      async (_, scope) => {
        // Cooked with a recipe that went with someone who left, though it's
        // public, so anyone can see it
        mealsWith({ 4: 20 })
        inLibrary.mockResolvedValue(new Set())
        visible.mockResolvedValue(new Set([20]))

        await expect(mealPlanService.setCooked(scope, [4])).resolves.toBe(false)
        expect(prisma.plannedMeal.updateMany).not.toHaveBeenCalled()
      },
    )

    it('changes only the meals whose recipes the plan’s people have', async () => {
      mealsWith({ 4: 3, 5: 20 })
      inLibrary.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateMany.mockResolvedValue({ count: 1 })

      await expect(
        mealPlanService.setCooked(HOME, [4, 5], '2026-10-12'),
      ).resolves.toBe(true)
      expect(prisma.plannedMeal.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: { in: [4] }, ...OURS } }),
      )
    })

    it('checks and changes them in turn with changes to the household', async () => {
      const tx = inTurn()
      tx.plannedMeal.findMany.mockResolvedValue([
        { id: 4, recipeId: 3 },
      ] as never)
      tx.plannedMeal.updateMany.mockResolvedValue({ count: 1 })
      inLibrary.mockResolvedValue(new Set([3]))

      await expect(mealPlanService.setCooked(ME, [4])).resolves.toBe(true)

      expect(households.changeHousehold).toHaveBeenCalledWith(
        HOUSEHOLD,
        expect.any(Function),
      )
      expect(inLibrary).toHaveBeenCalledWith(USER, [3], tx)
      expect(prisma.plannedMeal.updateMany).not.toHaveBeenCalled()
    })

    it('says when none of them are on the plan', async () => {
      mealsWith({})
      inLibrary.mockResolvedValue(new Set())

      await expect(
        mealPlanService.setCooked(ME, [4], '2026-10-12'),
      ).resolves.toBe(false)
      expect(prisma.plannedMeal.updateMany).not.toHaveBeenCalled()
    })

    it('says when they were taken off the plan meanwhile', async () => {
      mealsWith({ 4: 3 })
      inLibrary.mockResolvedValue(new Set([3]))
      prisma.plannedMeal.updateMany.mockResolvedValue({ count: 0 })

      await expect(
        mealPlanService.setCooked(ME, [4], '2026-10-12'),
      ).resolves.toBe(false)
    })

    it('changes nothing on the household’s plan once they’ve left it', async () => {
      const tx = inTurn()
      inTurnIn()

      await expect(mealPlanService.setCooked(HOME, [4])).resolves.toBe(false)
      expect(tx.plannedMeal.updateMany).not.toHaveBeenCalled()
    })
  })

  describe('recentMeals', () => {
    it('lists what was had on the plan in the eight weeks up to today', async () => {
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
        mealPlanService.recentMeals(ME, '2026-10-12'),
      ).resolves.toEqual([
        { recipeId: 3, lastHad: '2026-10-09', times: 3 },
        { recipeId: 4, lastHad: '2026-10-12', times: 1 },
      ])
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            ...MINE,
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

    it('looks back on the household’s plan for it', async () => {
      prisma.plannedMeal.findMany.mockResolvedValue([])

      await mealPlanService.recentMeals(HOME, '2026-10-12')

      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ...OURS, OR: expect.any(Array) },
        }),
      )
    })
  })
})
