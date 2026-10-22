/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import {
  claimForDeleting,
  countKept,
  countUploads,
  findUnused,
  recordStored,
  reserveImage,
  sumKeptBytes,
  unclaim,
} from './image-repository'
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

const STORED =
  'https://abc123.public.blob.vercel-storage.com/recipe-photos/photo-Xy7Qe2.jpg'

// The SQL a raw query ran, with ? for each value, and the values
function ranSql(raw: { mock: { calls: unknown[][] } }, call = 0) {
  const [strings, ...values] = raw.mock.calls[call] as [
    TemplateStringsArray,
    ...unknown[],
  ]
  return { sql: strings.join('?').replaceAll(/\s+/g, ' ').trim(), values }
}

beforeEach(() => {
  mockReset(prisma)
})

describe('server/recipe-image/image-repository', () => {
  describe('findUnused', () => {
    it('finds the photos on no recipe, not yet deleted, uploaded before then', async () => {
      const before = new Date('2026-10-21T10:00:00Z')
      prisma.$queryRaw.mockResolvedValue([{ id: 3, url: STORED }] as never)

      await expect(findUnused(before)).resolves.toEqual([
        { id: 3, url: STORED },
      ])

      const { sql, values } = ranSql(prisma.$queryRaw)
      expect(sql).toContain('WHERE "recipeId" IS NULL AND "deletedAt" IS NULL')
      // Prisma keeps times as UTC without a time zone
      expect(sql).toContain('AND "createdAt" < (? AT TIME ZONE \'UTC\')')
      expect(values).toEqual([before])
    })
  })

  describe('countKept', () => {
    it('counts someone’s photos that aren’t deleted', async () => {
      prisma.$queryRaw.mockResolvedValue([{ kept: 4 }] as never)

      await expect(countKept(7)).resolves.toBe(4)

      const { sql, values } = ranSql(prisma.$queryRaw)
      expect(sql).toContain('WHERE "userId" = ? AND "deletedAt" IS NULL')
      expect(values).toEqual([7])
    })

    it('counts in the transaction it’s given', async () => {
      const tx = mockDeep<PrismaClient>()
      tx.$queryRaw.mockResolvedValue([{ kept: 2 }] as never)

      await expect(countKept(7, tx)).resolves.toBe(2)

      expect(prisma.$queryRaw).not.toHaveBeenCalled()
    })
  })

  describe('countUploads', () => {
    it('counts someone’s uploads since then, in the transaction it’s given', async () => {
      const since = new Date('2026-10-21T09:00:00Z')
      const tx = mockDeep<PrismaClient>()
      tx.recipeImage.count.mockResolvedValue(3)

      await expect(countUploads(7, since, tx)).resolves.toBe(3)

      expect(tx.recipeImage.count).toHaveBeenCalledWith({
        where: { userId: 7, createdAt: { gte: since } },
      })
      expect(prisma.recipeImage.count).not.toHaveBeenCalled()
    })
  })

  describe('sumKeptBytes', () => {
    it('adds up the bytes of the photos that aren’t deleted', async () => {
      // Postgres sums them as a bigint
      const kept = 1_234_567
      prisma.$queryRaw.mockResolvedValue([{ bytes: BigInt(kept) }] as never)

      await expect(sumKeptBytes()).resolves.toBe(kept)

      const { sql, values } = ranSql(prisma.$queryRaw)
      expect(sql).toContain('sum("bytes")')
      expect(sql).toContain('WHERE "deletedAt" IS NULL')
      expect(values).toEqual([])
    })
  })

  describe('reserveImage', () => {
    beforeEach(() => {
      prisma.$transaction.mockImplementation((async (
        reserve: (tx: typeof prisma) => unknown,
      ) => reserve(prisma)) as never)
      prisma.recipeImage.create.mockResolvedValue({ id: 9 } as never)
    })

    it('counts and adds the row while holding the upload lock', async () => {
      const refuse = jest.fn(async () => {})

      await expect(reserveImage(7, 900_000, refuse)).resolves.toEqual({
        id: 9,
      })

      expect(ranSql(prisma.$executeRaw).sql).toBe(
        'SELECT pg_advisory_xact_lock(?)',
      )
      expect(refuse).toHaveBeenCalledWith(prisma)
      expect(prisma.recipeImage.create).toHaveBeenCalledWith({
        data: {
          userId: 7,
          url: expect.stringMatching(/^pending:/),
          bytes: 900_000,
        },
        select: { id: true },
      })
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        refuse.mock.invocationCallOrder[0],
      )
      expect(refuse.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.recipeImage.create.mock.invocationCallOrder[0],
      )
    })

    it('gives each reservation its own address until its file is stored', async () => {
      const refuse = jest.fn(async () => {})

      await reserveImage(7, 10, refuse)
      await reserveImage(7, 10, refuse)

      const [first, second] = prisma.recipeImage.create.mock.calls.map(
        ([{ data }]) => data.url,
      )
      expect(first).not.toBe(second)
    })

    it('adds no row when the upload is refused', async () => {
      const refusal = { error: 'PHOTO_LIMIT' }

      await expect(
        reserveImage(7, 10, jest.fn().mockResolvedValue(refusal)),
      ).resolves.toEqual({ refused: refusal })
      expect(prisma.recipeImage.create).not.toHaveBeenCalled()
    })
  })

  describe('recordStored', () => {
    it('gives the reserved row the stored file’s address and size', async () => {
      await recordStored(9, STORED, 51_300)

      expect(prisma.recipeImage.update).toHaveBeenCalledWith({
        where: { id: 9 },
        data: { url: STORED, bytes: 51_300 },
      })
    })
  })

  describe('claimForDeleting', () => {
    it.each([
      [1, true],
      [0, false],
    ])(
      'notes a photo on no recipe as deleted (%i changed: %s)',
      async (changed, claimed) => {
        prisma.$executeRaw.mockResolvedValue(changed as never)

        await expect(claimForDeleting(3)).resolves.toBe(claimed)

        const { sql, values } = ranSql(prisma.$executeRaw)
        expect(sql).toContain(
          'SET "deletedAt" = (now() AT TIME ZONE \'UTC\') WHERE "id" = ? AND "recipeId" IS NULL AND "deletedAt" IS NULL',
        )
        expect(values).toEqual([3])
      },
    )
  })

  describe('unclaim', () => {
    it('puts the photo back for the next cleanup', async () => {
      await unclaim(3)

      const { sql, values } = ranSql(prisma.$executeRaw)
      expect(sql).toBe(
        'UPDATE "RecipeImage" SET "deletedAt" = NULL WHERE "id" = ?',
      )
      expect(values).toEqual([3])
    })
  })
})
