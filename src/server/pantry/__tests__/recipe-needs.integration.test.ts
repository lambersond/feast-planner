/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { GET } from '@/app/api/pantry/recipe-needs/route'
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
const SAM = 8
const HOUSEHOLD = 40

const line = (
  recipeId: number,
  quantity: string,
  name: string,
  section?: string,
) => ({ recipeId, quantity, name, section })

const get = () =>
  GET(new NextRequest('http://localhost/api/pantry/recipe-needs'), {})

beforeEach(() => {
  mockReset(prisma)
  jest.mocked(getToken).mockResolvedValue({ id: ALEX } as never)
  prisma.householdMember.findUnique.mockResolvedValue({
    householdId: HOUSEHOLD,
  } as never)
  prisma.household.findUnique.mockResolvedValue({
    name: 'Home',
    members: [
      { userId: ALEX, user: { name: 'Alex', email: '' } },
      { userId: SAM, user: { name: 'Sam', email: '' } },
    ],
  } as never)
  // The household's library: Sam's shakshuka, Alex's omelette, and a pot
  // roast with no ingredients
  prisma.recipe.findMany.mockResolvedValue([
    { id: 12 },
    { id: 11 },
    { id: 10 },
  ] as never)
  prisma.ingredient.findMany.mockResolvedValue([
    line(12, '1', 'red bell pepper, seeded and diced'),
    line(12, '1', 'pepper, diced'),
    line(12, '6', 'large eggs'),
    line(12, '', 'Kosher salt and freshly ground black pepper'),
    line(12, '1/2 cup', 'crumbled feta cheese', 'For serving:'),
    line(11, '3', 'large eggs'),
    line(11, '1 cup', 'baby spinach, roughly chopped'),
    line(11, '1 tsp', 'kosher salt'),
    line(11, '', 'salt, to taste'),
    line(11, '1 tbsp', 'chopped chives, for garnish'),
  ] as never)
  // The household keeps no swaps (swap-routes.integration.test.ts)
  prisma.personalSwap.findMany.mockResolvedValue([])
})

describe('recipe needs route', () => {
  it('gives what each recipe in the household’s library needs, newest first, keyed as the pantry pairs', async () => {
    const response = await get()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      recipes: [
        {
          recipeId: 12,
          listed: true,
          needs: [
            {
              match: 'black pepper',
              name: 'Ground black pepper',
              canAdd: true,
            },
            { match: 'salt', name: 'Kosher salt', canAdd: true },
            { match: 'egg', name: 'Large eggs', canAdd: true },
            // A recipe's pepper, which the pantry would keep as black pepper
            { match: 'pepper', name: 'Pepper', canAdd: false },
            { match: 'red bell pepper', name: 'Red bell pepper', canAdd: true },
          ],
        },
        {
          recipeId: 11,
          listed: true,
          needs: [
            { match: 'spinach', name: 'Baby spinach', canAdd: true },
            { match: 'salt', name: 'Kosher salt', canAdd: true },
            { match: 'egg', name: 'Large eggs', canAdd: true },
          ],
        },
        { recipeId: 10, listed: false, needs: [] },
      ],
      partial: false,
    })
    // Every member's saved recipes
    const [asked] = prisma.recipe.findMany.mock.calls[0]
    expect(asked?.where).toEqual({
      savedBy: { some: { id: { in: [ALEX, SAM] } } },
    })
  })

  it('requires a signed-in user', async () => {
    // getToken resolves to nothing when nobody is signed in
    jest.mocked(getToken).mockResolvedValue(undefined as never)

    const response = await get()

    expect(response.status).toBe(401)
    expect(prisma.recipe.findMany).not.toHaveBeenCalled()
  })
})
