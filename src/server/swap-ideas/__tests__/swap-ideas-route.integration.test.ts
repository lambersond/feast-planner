/** @jest-environment node */
import { generateText } from 'ai'
import { mockDeep, mockReset } from 'jest-mock-extended'
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from '@/app/api/recipe/[id]/swap-ideas/route'
import prismaClient from '@/lib/prisma'
import type { PrismaClient } from '@prisma/client'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
// The real SDK is an ES module and would call the AI Gateway
jest.mock('ai', () => ({
  generateText: jest.fn(),
  Output: { object: jest.fn(options => options) },
}))
// AI turned on, without setting the model in the environment
jest.mock('@/server/ai/models', () => ({
  aiModel: () => 'test/swap-ideas-model',
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>
const generate = jest.mocked(generateText)

const ALEX = 7
const SAM = 8
const CHILI = 12

// AI's answer for the chili
const ANSWER = {
  ideas: [
    {
      line: 1,
      use: 'Ground turkey',
      reason: 'less-saturated-fat',
      how: 'same-amount',
    },
  ],
}

// The answers kept, as the database keeps them
let kept: { key: string; ideas: unknown; createdAt: Date }[]

const askAs = (userId: number) => {
  jest.mocked(getToken).mockResolvedValue({ id: userId } as never)
  return POST(
    new NextRequest(`http://localhost/api/recipe/${CHILI}/swap-ideas`, {
      method: 'POST',
      headers: { 'sec-fetch-site': 'same-origin' },
      // Naming the chili's lines, as its page has them
      body: JSON.stringify({
        goal: 'healthier',
        names: ['ground beef', 'onion, diced'],
      }),
    }),
    { params: Promise.resolve({ id: String(CHILI) }) },
  )
}

beforeEach(() => {
  mockReset(prisma)
  kept = []
  // Alex's public chili, which Sam can see too
  prisma.recipe.findUnique.mockResolvedValue({
    id: CHILI,
    authorId: ALEX,
    title: 'Chili',
    tags: [],
    public: true,
    imported: false,
    sharedBy: '',
    ingredients: [
      { quantity: '1 lb', name: 'ground beef', swaps: [] },
      { quantity: '1', name: 'onion, diced', swaps: [] },
    ],
    steps: [],
  } as never)
  prisma.householdMember.findUnique.mockResolvedValue(undefined as never)
  prisma.user.findMany.mockResolvedValue([])
  prisma.$transaction.mockImplementation((async (
    change: (tx: typeof prisma) => unknown,
  ) => change(prisma)) as never)
  prisma.aiPageRead.count.mockResolvedValue(0)
  prisma.swapIdeas.findUnique.mockImplementation((async ({
    where,
  }: {
    where: { key: string }
  }) => kept.find(row => row.key === where.key)) as never)
  prisma.swapIdeas.upsert.mockImplementation((async ({
    create,
  }: {
    create: { key: string; ideas: unknown; createdAt: Date }
  }) => {
    kept.push(create)
    return { id: kept.length }
  }) as never)
  generate.mockResolvedValue({ output: ANSWER } as never)
})

describe('swap ideas route', () => {
  it('asks AI once for the first ask, counting it, and gives a second person the same answer from what was kept, counting nothing', async () => {
    const first = await askAs(ALEX)

    expect(first.status).toBe(200)
    const ideas = {
      ideas: [
        {
          line: 0,
          use: 'Ground turkey',
          reason: 'less-saturated-fat',
          how: 'same-amount',
          insteadOf: 'ground beef',
        },
      ],
      cut: false,
    }
    await expect(first.json()).resolves.toEqual(ideas)
    expect(prisma.aiPageRead.create).toHaveBeenCalledWith({
      data: { userId: ALEX, kind: 'SWAP_IDEAS' },
      select: { id: true },
    })
    expect(kept).toEqual([
      { key: expect.any(String), ideas: ANSWER, createdAt: expect.any(Date) },
    ])

    const second = await askAs(SAM)

    expect(second.status).toBe(200)
    await expect(second.json()).resolves.toEqual(ideas)
    expect(generate).toHaveBeenCalledTimes(1)
    expect(prisma.aiPageRead.create).toHaveBeenCalledTimes(1)
    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
  })
})
