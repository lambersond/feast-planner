/** @jest-environment node */
import { mockDeep } from 'jest-mock-extended'
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import * as repository from '../tag-repository'
import { GET, PATCH } from '@/app/api/recipe/tags/route'
import prismaClient from '@/lib/prisma'
import {
  findMembers,
  findMembership,
  readHousehold,
} from '@/server/household/household-repository'
import type { PrismaClient } from '@prisma/client'

jest.mock('server-only', () => ({}))
jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
jest.mock('@/server/household/household-repository', () => ({
  findMembership: jest.fn(),
  findMembers: jest.fn(),
  readHousehold: jest.fn(),
}))
jest.mock('../tag-repository')

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>
const db = jest.mocked(repository)

const YOU = 7
const SAM = 8
// Was in the household, and left while the change waited its turn
const JO = 9
// Outside it, with a public recipe the person saved
const OUTSIDER = 10
const HOUSEHOLD = 3
// The transaction the household's turn runs in
const TX = { transaction: 'household' } as never

type Row = { authorId: number; saverIds: number[]; tags: string[] }

// The recipes, as the database has them, by id
let recipes: Map<number, Row>

const tagged = (row: Row, tags: string[]) =>
  row.tags.some(tag => tags.includes(tag))

const tagsOf = (id: number) => recipes.get(id)?.tags

beforeEach(() => {
  recipes = new Map([
    [
      1,
      {
        authorId: YOU,
        saverIds: [YOU],
        tags: ['main-dish', 'quick', 'main dish'],
      },
    ],
    [2, { authorId: SAM, saverIds: [SAM], tags: ['main-dish'] }],
    [3, { authorId: OUTSIDER, saverIds: [OUTSIDER, YOU], tags: ['main-dish'] }],
    [4, { authorId: JO, saverIds: [JO, YOU], tags: ['main-dish'] }],
    [5, { authorId: YOU, saverIds: [YOU], tags: ['soup'] }],
    [6, { authorId: SAM, saverIds: [SAM], tags: ['soup', 'main-dish'] }],
  ])
  jest.mocked(getToken).mockResolvedValue({ id: YOU } as never)
  jest.mocked(findMembership).mockResolvedValue({ householdId: HOUSEHOLD })
  jest.mocked(findMembers).mockResolvedValue({
    name: '',
    members: [SAM, YOU].map(userId => ({
      userId,
      user: { name: '', email: `${userId}@example.com` },
    })),
  })
  jest
    .mocked(readHousehold)
    .mockImplementation((_householdId, read) => read(TX))

  db.findTaggedBy.mockImplementation(async (_db, makerIds, tags) =>
    [...recipes]
      .filter(([, row]) => makerIds.includes(row.authorId) && tagged(row, tags))
      .map(([id, row]) => ({ id, tags: row.tags })),
  )
  db.countTaggedBy.mockImplementation(
    async (makerIds, tags) =>
      [...recipes.values()].filter(
        row => makerIds.includes(row.authorId) && tagged(row, tags),
      ).length,
  )
  db.countOthersTagged.mockImplementation(
    async (userIds, tags) =>
      [...recipes.values()].filter(
        row =>
          row.saverIds.some(id => userIds.includes(id)) &&
          !userIds.includes(row.authorId) &&
          tagged(row, tags),
      ).length,
  )
  db.setTags.mockImplementation(async (_db, changes) => {
    for (const { id, tags } of changes) {
      const row = recipes.get(id)
      if (row) row.tags = tags
    }
  })
})

const send = (body: unknown) =>
  PATCH(
    new NextRequest('http://localhost/api/recipe/tags', {
      method: 'PATCH',
      body: JSON.stringify(body),
      headers: { 'sec-fetch-site': 'same-origin' },
    }),
    {},
  )

describe('changing labels across recipes', () => {
  it('merges a label on the person’s and their household’s recipes, once each, keeping others’', async () => {
    const response = await send({ from: ['main-dish'], to: 'Main Dish' })

    await expect(response.json()).resolves.toEqual({ changed: 3, kept: 2 })
    expect(tagsOf(1)).toEqual(['main dish', 'quick'])
    expect(tagsOf(2)).toEqual(['main dish'])
    expect(tagsOf(6)).toEqual(['soup', 'main dish'])
    // Saved from outside the household, and made by someone who left it
    expect(tagsOf(3)).toEqual(['main-dish'])
    expect(tagsOf(4)).toEqual(['main-dish'])
    expect(tagsOf(5)).toEqual(['soup'])
  })

  it('does it all in the household’s turn, in one transaction', async () => {
    await send({ from: ['quick'] })

    expect(readHousehold).toHaveBeenCalledWith(HOUSEHOLD, expect.any(Function))
    expect(findMembers).toHaveBeenCalledWith(HOUSEHOLD, TX)
    expect(db.findTaggedBy).toHaveBeenCalledWith(TX, [SAM, YOU], ['quick'])
    expect(db.setTags).toHaveBeenCalledWith(TX, [
      { id: 1, tags: ['main-dish', 'main dish'] },
    ])
    expect(db.countOthersTagged).toHaveBeenCalledWith([SAM, YOU], ['quick'], TX)
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('says what it would do beforehand, changing nothing', async () => {
    const response = await GET(
      new NextRequest(
        'http://localhost/api/recipe/tags?from=main-dish&to=main%20dish',
      ),
      {},
    )

    await expect(response.json()).resolves.toEqual({ changed: 3, kept: 2 })
    expect(db.setTags).not.toHaveBeenCalled()
    expect(tagsOf(1)).toEqual(['main-dish', 'quick', 'main dish'])
  })
})
