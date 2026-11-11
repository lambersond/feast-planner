/** @jest-environment node */
import { mockDeep } from 'jest-mock-extended'
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import * as repository from '../tag-repository'
import { GET, POST } from '@/app/api/recipe/tags/add/route'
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
// The transactions the change runs in: the household's turn, or the
// person's own without one
const TX = { transaction: 'household' } as never
const OWN_TX = { transaction: 'own' } as never

// 19 labels, one short of the most a recipe has
const NINETEEN = Array.from({ length: 19 }, (_, index) => `tag ${index}`)

type Row = { authorId: number; tags: string[] }

// The recipes, as the database has them, by id
let recipes: Map<number, Row>

const tagsOf = (id: number) => recipes.get(id)?.tags

const madeBy = (makerIds: number[], recipeIds: number[]) =>
  [...recipes]
    .filter(
      ([id, row]) => recipeIds.includes(id) && makerIds.includes(row.authorId),
    )
    .map(([id, row]) => ({ id, tags: row.tags }))
    .toSorted((a, b) => a.id - b.id)

beforeEach(() => {
  recipes = new Map([
    [1, { authorId: YOU, tags: ['soup'] }],
    [2, { authorId: SAM, tags: ['weeknight', 'quick'] }],
    [3, { authorId: YOU, tags: NINETEEN }],
    [4, { authorId: SAM, tags: [...NINETEEN, 'soup'] }],
    [5, { authorId: OUTSIDER, tags: [] }],
    [6, { authorId: JO, tags: [] }],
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
  prisma.$transaction.mockImplementation((async (change: never) =>
    (change as (tx: unknown) => unknown)(OWN_TX)) as never)

  db.lockMadeBy.mockImplementation(async (_db, makerIds, recipeIds) =>
    madeBy(makerIds, recipeIds),
  )
  db.findMadeBy.mockImplementation(async (makerIds, recipeIds) =>
    madeBy(makerIds, recipeIds),
  )
  db.setTags.mockImplementation(async (_db, changes) => {
    for (const { id, tags } of changes) {
      const row = recipes.get(id)
      if (row) row.tags = tags
    }
  })
})

const send = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/recipe/tags/add', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'sec-fetch-site': 'same-origin' },
    }),
    {},
  )

// Every recipe, a gone one, and two labels: one new to all, and one that
// recipe 2 has already
const EVERY = { recipeIds: [1, 2, 3, 4, 5, 6, 99], add: ['Quick', 'dinner'] }

describe('adding labels to recipes', () => {
  it('adds them to the person’s and their household’s recipes, as many as fit, keeping others’', async () => {
    const response = await send(EVERY)

    await expect(response.json()).resolves.toEqual({
      changed: 3,
      unchanged: 0,
      full: 2,
      noRoom: 1,
      kept: 3,
    })
    expect(tagsOf(1)).toEqual(['soup', 'quick', 'dinner'])
    expect(tagsOf(2)).toEqual(['weeknight', 'quick', 'dinner'])
    // One short of the limit, it takes the first; at it, it takes none
    expect(tagsOf(3)).toEqual([...NINETEEN, 'quick'])
    expect(tagsOf(4)).toEqual([...NINETEEN, 'soup'])
    // Saved from outside the household, and made by someone who left it
    expect(tagsOf(5)).toEqual([])
    expect(tagsOf(6)).toEqual([])
  })

  it('counts recipes that have them all already, changing nothing of theirs', async () => {
    const response = await send({ recipeIds: [1, 2], add: ['quick'] })

    await expect(response.json()).resolves.toEqual({
      changed: 1,
      unchanged: 1,
      full: 0,
      noRoom: 0,
      kept: 0,
    })
    expect(db.setTags).toHaveBeenCalledWith(TX, [
      { id: 1, tags: ['soup', 'quick'] },
    ])
  })

  it('does it all in the household’s turn, in one transaction, with one locking read and one write', async () => {
    await send(EVERY)

    expect(readHousehold).toHaveBeenCalledWith(HOUSEHOLD, expect.any(Function))
    expect(findMembers).toHaveBeenCalledWith(HOUSEHOLD, TX)
    expect(db.lockMadeBy).toHaveBeenCalledTimes(1)
    expect(db.lockMadeBy).toHaveBeenCalledWith(
      TX,
      [SAM, YOU],
      [1, 2, 3, 4, 5, 6, 99],
    )
    expect(db.setTags).toHaveBeenCalledTimes(1)
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('adds them to the person’s own recipes alone, in a transaction, outside a household', async () => {
    jest.mocked(findMembership).mockReset()

    const response = await send(EVERY)

    await expect(response.json()).resolves.toMatchObject({
      changed: 2,
      kept: 5,
    })
    expect(db.lockMadeBy).toHaveBeenCalledWith(OWN_TX, [YOU], EVERY.recipeIds)
    expect(tagsOf(2)).toEqual(['weeknight', 'quick'])
  })

  it('says what it would do beforehand, changing nothing', async () => {
    const response = await GET(
      new NextRequest(
        `http://localhost/api/recipe/tags/add?${EVERY.recipeIds
          .map(id => `id=${id}`)
          .join('&')}&add=quick&add=dinner`,
      ),
      {},
    )

    await expect(response.json()).resolves.toEqual({
      changed: 3,
      unchanged: 0,
      full: 2,
      noRoom: 1,
      kept: 3,
    })
    expect(db.findMadeBy).toHaveBeenCalledWith([SAM, YOU], EVERY.recipeIds)
    expect(db.setTags).not.toHaveBeenCalled()
    expect(tagsOf(1)).toEqual(['soup'])
  })
})
