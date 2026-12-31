/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { deleteOldIdeas, findIdeas, keepIdeas } from './swap-ideas-repository'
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

const NOW = new Date('2026-12-30T12:00:00.000Z')
const SINCE = new Date('2026-10-01T12:00:00.000Z')
const IDEAS = {
  ideas: [
    {
      line: 1,
      use: 'Ground turkey',
      reason: 'less-saturated-fat' as const,
      how: 'same-amount' as const,
    },
  ],
}

beforeEach(() => {
  mockReset(prisma)
})

afterEach(() => {
  jest.useRealTimers()
})

describe('server/swap-ideas/swap-ideas-repository', () => {
  it.each([
    ['kept since then', SINCE, IDEAS],
    ['kept before then', new Date(SINCE.getTime() - 1), undefined],
  ])(
    'finds the answer kept under a key only when it was %s',
    async (_case, createdAt, found) => {
      prisma.swapIdeas.findUnique.mockResolvedValue({
        ideas: IDEAS,
        createdAt,
      } as never)

      await expect(findIdeas('key', SINCE)).resolves.toEqual(found)
      expect(prisma.swapIdeas.findUnique).toHaveBeenCalledWith({
        where: { key: 'key' },
        select: { ideas: true, createdAt: true },
      })
    },
  )

  it('finds nothing when nothing was kept under a key', async () => {
    prisma.swapIdeas.findUnique.mockResolvedValue(undefined as never)

    await expect(findIdeas('key', SINCE)).resolves.toBeUndefined()
  })

  it('keeps an answer under its key from now, in place of one kept before', async () => {
    jest.useFakeTimers({ now: NOW })

    await keepIdeas('key', IDEAS)

    expect(prisma.swapIdeas.upsert).toHaveBeenCalledWith({
      where: { key: 'key' },
      create: { key: 'key', ideas: IDEAS, createdAt: NOW },
      update: { ideas: IDEAS, createdAt: NOW },
      select: { id: true },
    })
  })

  it('deletes the answers kept before a time, giving how many', async () => {
    prisma.swapIdeas.deleteMany.mockResolvedValue({ count: 4 })

    await expect(deleteOldIdeas(SINCE)).resolves.toBe(4)
    expect(prisma.swapIdeas.deleteMany).toHaveBeenCalledWith({
      where: { createdAt: { lt: SINCE } },
    })
  })
})
