/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import {
  changeSharesOf,
  deleteEnded,
  endShare,
  endShares,
  findOpen,
  findWorking,
} from './share-repository'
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

const NOW = new Date('2026-11-01T12:00:00.000Z')

beforeEach(() => {
  mockReset(prisma)
  prisma.$transaction.mockImplementation((async (
    change: (tx: typeof prisma) => unknown,
  ) => change(prisma)) as never)
})

describe('server/recipe-share/share-repository', () => {
  it('changes someone’s links in turn, under a lock of their own', async () => {
    const change = jest.fn(async () => 'changed')

    await expect(changeSharesOf(7, change)).resolves.toBe('changed')

    const [strings, ...values] = prisma.$executeRaw.mock.calls[0]
    expect((strings as TemplateStringsArray).join('?')).toContain(
      'pg_advisory_xact_lock(?::int, ?::int)',
    )
    expect(values[1]).toBe(7)
    expect(change).toHaveBeenCalledWith(prisma)
  })

  it('finds a link by its token’s hash only while it works', async () => {
    await findOpen('hash', NOW)

    expect(prisma.recipeShare.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tokenHash: 'hash', expiresAt: { gt: NOW } },
      }),
    )
  })

  it('finds the sharer’s link to a recipe only while it works', async () => {
    await findWorking(prisma, 7, 1, NOW)

    expect(prisma.recipeShare.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { recipeId: 1, sharerId: 7, expiresAt: { gt: NOW } },
      }),
    )
  })

  it('ends the sharer’s working links to a recipe as of now', async () => {
    await endShares(7, 1, NOW)

    expect(prisma.recipeShare.updateMany).toHaveBeenCalledWith({
      where: { recipeId: 1, sharerId: 7, expiresAt: { gt: NOW } },
      data: { expiresAt: NOW },
    })
  })

  it('ends a working link by its token’s hash only for whoever made it', async () => {
    await endShare('hash', 7, NOW)

    expect(prisma.recipeShare.updateMany).toHaveBeenCalledWith({
      where: { tokenHash: 'hash', sharerId: 7, expiresAt: { gt: NOW } },
      data: { expiresAt: NOW },
    })
  })

  it('deletes only links that have ended and were made over a day ago', async () => {
    const dayAgo = new Date('2026-10-31T12:00:00.000Z')
    prisma.recipeShare.deleteMany.mockResolvedValue({ count: 2 })

    await expect(deleteEnded(NOW, dayAgo)).resolves.toBe(2)
    expect(prisma.recipeShare.deleteMany).toHaveBeenCalledWith({
      where: { expiresAt: { lte: NOW }, createdAt: { lt: dayAgo } },
    })
  })
})
