/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { GET } from '@/app/api/pantry/recipe-needs/route'
import { PUT } from '@/app/api/recipe/[id]/swaps/route'
import prismaClient from '@/lib/prisma'
import type { PrismaClient } from '@prisma/client'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
// The pantry's receipt reading loads the AI SDK, an ES module
jest.mock('ai', () => ({
  generateText: jest.fn(),
  Output: { object: jest.fn() },
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const ALEX = 7
const HOUSEHOLD = 40
const CHILI = 12

type SwapRow = {
  householdId?: number
  userId?: number
  recipeId: number
  insteadOf: string
  name: string
  use: string
}

// The swaps kept, as the database keeps them
let swaps: SwapRow[]

const line = (quantity: string, name: string) => ({
  recipeId: CHILI,
  quantity,
  name,
  section: undefined,
  swaps: [],
})

// Alex's chili, in the household's library
const LINES = [line('1 lb', 'ground beef'), line('1', 'onion, diced')]

beforeEach(() => {
  mockReset(prisma)
  swaps = []
  jest.mocked(getToken).mockResolvedValue({ id: ALEX } as never)
  prisma.householdMember.findUnique.mockResolvedValue({
    householdId: HOUSEHOLD,
  } as never)
  prisma.household.findUnique.mockResolvedValue({
    name: 'Home',
    members: [{ userId: ALEX, user: { name: 'Alex', email: '' } }],
  } as never)
  prisma.$transaction.mockImplementation((async (
    change: (tx: typeof prisma) => unknown,
  ) => change(prisma)) as never)
  prisma.recipe.findUnique.mockResolvedValue({
    id: CHILI,
    authorId: ALEX,
    title: 'Chili',
    tags: [],
    public: false,
    imported: false,
    sharedBy: '',
    ingredients: LINES,
    steps: [],
  } as never)
  prisma.recipe.findMany.mockResolvedValue([{ id: CHILI }] as never)
  prisma.ingredient.findMany.mockResolvedValue(LINES as never)
  prisma.personalSwap.count.mockResolvedValue(0)
  prisma.personalSwap.createMany.mockImplementation((async ({
    data,
  }: {
    data: SwapRow[]
  }) => {
    swaps.push(...data)
    return { count: data.length }
  }) as never)
  prisma.personalSwap.findMany.mockImplementation((async () =>
    swaps.filter(swap => swap.householdId === HOUSEHOLD)) as never)
})

describe('swap routes', () => {
  it('keeps the household’s swap for a recipe, which the recipe’s needs then give', async () => {
    const saved = await PUT(
      new NextRequest(`http://localhost/api/recipe/${CHILI}/swaps`, {
        method: 'PUT',
        headers: { 'sec-fetch-site': 'same-origin' },
        body: JSON.stringify({
          swaps: [{ insteadOf: 'ground beef', use: 'ground turkey' }],
        }),
      }),
      { params: Promise.resolve({ id: String(CHILI) }) },
    )

    expect(saved.status).toBe(204)
    expect(swaps).toEqual([
      {
        householdId: HOUSEHOLD,
        recipeId: CHILI,
        insteadOf: 'ground beef',
        name: 'Ground beef',
        use: 'Ground turkey',
      },
    ])

    const needs = await GET(
      new NextRequest('http://localhost/api/pantry/recipe-needs'),
      {},
    )

    await expect(needs.json()).resolves.toEqual({
      recipes: [
        {
          recipeId: CHILI,
          listed: true,
          needs: [
            {
              match: 'ground beef',
              name: 'Ground beef',
              canAdd: true,
              swaps: ['ground turkey'],
            },
            { match: 'onion', name: 'Onion', canAdd: true },
          ],
        },
      ],
      partial: false,
    })
  })
})
