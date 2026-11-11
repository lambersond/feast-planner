/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import {
  countOthersTagged,
  countTaggedBy,
  findMadeBy,
  findTaggedBy,
  lockMadeBy,
  setTags,
} from './tag-repository'
import prismaClient from '@/lib/prisma'
import type { PrismaClient } from '@prisma/client'

jest.mock('server-only', () => ({}))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

// A raw statement's SQL, with ? for each value, and its values
function statement(call: unknown[]) {
  const [strings, ...values] = call as [TemplateStringsArray, ...unknown[]]
  return { sql: strings.join('?').replaceAll(/\s+/g, ' '), values }
}

beforeEach(() => mockReset(prisma))

describe('server/recipe/tag-repository', () => {
  it('finds the makers’ recipes with any of the tags, locked in order', async () => {
    await findTaggedBy(prisma, [7, 8], ['main-dish', 'quick'])

    const { sql, values } = statement(prisma.$queryRaw.mock.calls[0])
    expect(sql).toContain(
      'WHERE "authorId" = ANY(?::int[]) AND "tags" && ?::text[] ORDER BY "id" FOR UPDATE',
    )
    expect(values).toEqual([
      [7, 8],
      ['main-dish', 'quick'],
    ])
  })

  it('finds those of the recipes the makers made, locked in order', async () => {
    await lockMadeBy(prisma, [7, 8], [12, 3])

    const { sql, values } = statement(prisma.$queryRaw.mock.calls[0])
    expect(sql.trim()).toBe(
      'SELECT "id", "tags" FROM "Recipe" WHERE "id" = ANY(?::int[]) AND "authorId" = ANY(?::int[]) ORDER BY "id" FOR UPDATE',
    )
    expect(values).toEqual([
      [12, 3],
      [7, 8],
    ])
  })

  it('finds those of the recipes the makers made, with just their tags', async () => {
    await findMadeBy([7, 8], [12, 3])

    expect(prisma.recipe.findMany).toHaveBeenCalledWith({
      where: { id: { in: [12, 3] }, authorId: { in: [7, 8] } },
      select: { id: true, tags: true },
    })
  })

  it('counts the makers’ recipes with any of the tags', async () => {
    await countTaggedBy([7, 8], ['quick'])

    expect(prisma.recipe.count).toHaveBeenCalledWith({
      where: { authorId: { in: [7, 8] }, tags: { hasSome: ['quick'] } },
    })
  })

  it('counts the recipes in their library with any of the tags that none of them made', async () => {
    await countOthersTagged([7, 8], ['quick'], prisma)

    expect(prisma.recipe.count).toHaveBeenCalledWith({
      where: {
        savedBy: { some: { id: { in: [7, 8] } } },
        authorId: { notIn: [7, 8] },
        tags: { hasSome: ['quick'] },
      },
    })
  })

  it('gives each recipe its own tags in order, in one statement, as Prisma dates its writes', async () => {
    const changes = [
      { id: 1, tags: ['dinner', 'quick'] },
      { id: 2, tags: [] },
    ]

    await setTags(prisma, changes)

    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1)
    const { sql, values } = statement(prisma.$executeRaw.mock.calls[0])
    expect(sql.trim()).toBe(
      'UPDATE "Recipe" AS recipe SET "tags" = ARRAY( SELECT listed.tag FROM jsonb_array_elements_text(changed.tags) WITH ORDINALITY AS listed(tag, position) ORDER BY listed.position), "updatedAt" = (now() AT TIME ZONE \'UTC\') FROM jsonb_to_recordset(?::jsonb) AS changed(id int, tags jsonb) WHERE recipe."id" = changed.id',
    )
    expect(values).toEqual([JSON.stringify(changes)])
  })

  it('writes nothing for no changes', async () => {
    await setTags(prisma, [])

    expect(prisma.$executeRaw).not.toHaveBeenCalled()
  })
})
