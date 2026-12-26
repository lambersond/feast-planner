/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { GET } from './route'
import prismaClient from '@/lib/prisma'
import { recipeService } from '@/server/recipe'
import type { PrismaClient } from '@prisma/client'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
jest.mock('@/server/recipe', () => ({
  recipeService: { getLibrary: jest.fn() },
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>
const service = jest.mocked(recipeService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const summary = {
  id: 5,
  authorId: 2,
  title: 'Soup',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  public: false,
  tags: [],
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
  calories: 0,
}

const get = () => GET(new NextRequest('http://localhost/api/user'), {})

beforeEach(() => {
  mockReset(prisma)
})

describe('GET /api/user', () => {
  it('requires a signed-in user', async () => {
    signIn()

    const response = await get()

    expect(response.status).toBe(401)
    expect(service.getLibrary).not.toHaveBeenCalled()
  })

  it('gives the account with the household’s recipes, saying whose', async () => {
    signIn(1)
    prisma.user.findUnique.mockResolvedValue({ id: 1, name: 'Alex' } as never)
    service.getLibrary.mockResolvedValue([
      { ...summary, authorId: 1 },
      { ...summary, id: 6, addedBy: 'Sam' },
    ])

    const response = await get()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      id: 1,
      name: 'Alex',
      recipes: [
        { ...summary, authorId: 1 },
        { ...summary, id: 6, addedBy: 'Sam' },
      ],
    })
    expect(service.getLibrary).toHaveBeenCalledWith(1)
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      omit: { stripeCustomerId: true, supportTier: true },
    })
  })

  it('gives no recipes for an account that’s gone', async () => {
    signIn(1)
    prisma.user.findUnique.mockResolvedValue(undefined as never)
    service.getLibrary.mockResolvedValue([])

    const response = await get()

    await expect(response.json()).resolves.toEqual({ recipes: [] })
  })
})
