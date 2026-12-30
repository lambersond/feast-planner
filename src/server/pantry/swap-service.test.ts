/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { saveSwaps, viewsFor } from './swap-service'
import prismaClient from '@/lib/prisma'
import type { RecipeLine, SwapsRecipe } from './types'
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
const ME: PlanScope = { name: 'me', userId: USER }
const HOME: PlanScope = {
  name: 'household',
  userId: USER,
  householdId: HOUSEHOLD,
}

const line = (quantity: string, name: string): RecipeLine => ({
  quantity,
  name,
})

// A chili that needs ground beef, by that match, and onion
const CHILI: SwapsRecipe = {
  id: 3,
  ingredients: [line('1 lb', 'lean ground beef'), line('1', 'onion, diced')],
}

// The SQL of each raw statement run, in order
const sqlRun = () =>
  prisma.$executeRaw.mock.calls.map(([strings, ...values]) => ({
    sql: (strings as unknown as string[]).join('?'),
    values,
  }))

beforeEach(() => {
  mockReset(prisma)
  prisma.$transaction.mockImplementation((async (
    change: (tx: typeof prisma) => unknown,
  ) => change(prisma)) as never)
  prisma.personalSwap.count.mockResolvedValue(0)
})

describe('server/pantry/swap-service', () => {
  describe('saveSwaps', () => {
    it('keeps one swap for each need, the last given, tidied, with the need’s name now, in turn with changes to the pantry', async () => {
      await expect(
        saveSwaps(HOME, CHILI, [
          { insteadOf: 'ground beef', use: 'ground chicken' },
          { insteadOf: 'ground beef', use: 'ground  turkey.' },
        ]),
      ).resolves.toBeUndefined()

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      expect(sqlRun()).toEqual([
        {
          sql: 'SELECT pg_advisory_xact_lock(?::int, ?::int)',
          values: [7_520_662, HOUSEHOLD],
        },
      ])
      expect(prisma.personalSwap.deleteMany).toHaveBeenCalledWith({
        where: { householdId: HOUSEHOLD, recipeId: 3 },
      })
      expect(prisma.personalSwap.createMany).toHaveBeenCalledWith({
        data: [
          {
            householdId: HOUSEHOLD,
            recipeId: 3,
            insteadOf: 'ground beef',
            // The recipe's, never what's sent
            name: 'Lean ground beef',
            use: 'Ground turkey',
          },
        ],
      })
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.personalSwap.deleteMany.mock.invocationCallOrder[0],
      )
    })

    it('says the recipe changed, before anything else and writing nothing, when it no longer needs one', async () => {
      await expect(
        saveSwaps(ME, CHILI, [
          { insteadOf: 'ground beef', use: 'Fresh' },
          { insteadOf: 'black bean', use: 'Pinto beans' },
        ]),
      ).resolves.toEqual({
        error: 'CHANGED',
        message: 'This recipe has changed. Refresh the page, then try again.',
      })

      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it.each([
      ['Fresh', 'NOT_A_FOOD', 'Write a food, like “ground turkey”.'],
      [
        'ground beef, 85% lean',
        'SAME_AS_RECIPE',
        'That’s what the recipe uses already.',
      ],
    ])(
      'refuses %j on its need’s box, writing nothing',
      async (use, error, message) => {
        await expect(
          saveSwaps(ME, CHILI, [
            { insteadOf: 'onion', use: 'Shallot' },
            { insteadOf: 'ground beef', use },
          ]),
        ).resolves.toEqual({ error, message, insteadOf: 'ground beef' })

        expect(prisma.$transaction).not.toHaveBeenCalled()
      },
    )

    it.each([
      [
        'a person’s own kitchen, full',
        ME,
        300,
        'You’ve kept 300 swaps, the most there can be. Remove some from other recipes to keep more.',
      ],
      [
        'a household’s kitchen, full',
        HOME,
        300,
        'Your household has kept 300 swaps, the most there can be. Remove some from other recipes to keep more.',
      ],
      [
        'a kitchen with room for fewer',
        ME,
        299,
        'You have room for 1 swap on this recipe. Leave some boxes empty, or remove some from other recipes.',
      ],
    ])(
      'refuses to keep more than 300 in %s',
      async (_case, scope, others, message) => {
        // Those on other recipes count
        prisma.personalSwap.count.mockResolvedValue(others)

        await expect(
          saveSwaps(scope, CHILI, [
            { insteadOf: 'ground beef', use: 'Ground turkey' },
            { insteadOf: 'onion', use: 'Shallot' },
          ]),
        ).resolves.toEqual({ error: 'FULL', message })

        expect(prisma.personalSwap.count).toHaveBeenCalledWith({
          where: expect.objectContaining({ recipeId: { not: 3 } }),
        })
        expect(prisma.personalSwap.deleteMany).not.toHaveBeenCalled()
      },
    )

    it('replaces a recipe’s swaps at the most a kitchen keeps', async () => {
      prisma.personalSwap.count.mockResolvedValue(298)

      await expect(
        saveSwaps(ME, CHILI, [
          { insteadOf: 'ground beef', use: 'Ground turkey' },
          { insteadOf: 'onion', use: 'Shallot' },
        ]),
      ).resolves.toBeUndefined()

      expect(prisma.personalSwap.createMany).toHaveBeenCalledTimes(1)
    })
  })

  describe('viewsFor', () => {
    it('reads nothing for no recipes', async () => {
      await expect(viewsFor(ME, [])).resolves.toEqual(new Map())

      expect(prisma.personalSwap.findMany).not.toHaveBeenCalled()
    })

    it('gives each recipe that needs something, or keeps swaps, its own view, from one read', async () => {
      prisma.personalSwap.findMany.mockResolvedValue([
        {
          recipeId: 3,
          insteadOf: 'ground beef',
          name: 'Lean ground beef',
          use: 'Ground turkey',
        },
        // On a recipe that now needs nothing
        { recipeId: 7, insteadOf: 'onion', name: 'Onion', use: 'Shallot' },
      ] as never)
      const soup = { id: 5, ingredients: [line('1', 'onion')] }
      const water = { id: 6, ingredients: [line('1 cup', 'water')] }
      const emptied = { id: 7, ingredients: [] }

      const views = await viewsFor(HOME, [CHILI, soup, water, emptied])

      expect(prisma.personalSwap.findMany).toHaveBeenCalledTimes(1)
      expect(prisma.personalSwap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { householdId: HOUSEHOLD, recipeId: { in: [3, 5, 6, 7] } },
        }),
      )
      expect([...views.keys()]).toEqual([3, 5, 7])
      expect(views.get(3)).toMatchObject({
        household: true,
        byLine: [[{ use: 'Ground turkey' }], []],
      })
      expect(views.get(5)?.byLine).toEqual([[]])
      expect(views.get(7)).toMatchObject({
        needs: [],
        gone: [{ name: 'Onion', use: 'Shallot' }],
      })
    })
  })
})
