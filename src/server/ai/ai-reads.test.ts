/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { deleteOldAiReads, startAiRead } from './ai-reads'
import { AI_READS_PER_DAY, AI_READS_SITE_PER_DAY } from '@/constants'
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

const NOW = new Date('2026-12-26T12:00:00Z')
const DAY_AGO = new Date('2026-12-25T12:00:00Z')

// The reads counted so far: the person's, then everyone's
function counted(own: number, everyone: number) {
  prisma.aiPageRead.count
    .mockResolvedValueOnce(own)
    .mockResolvedValueOnce(everyone)
}

beforeEach(() => {
  mockReset(prisma)
  prisma.$transaction.mockImplementation((async (
    start: (tx: typeof prisma) => unknown,
  ) => start(prisma)) as never)
  jest.useFakeTimers({
    now: NOW,
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  })
  jest.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  jest.useRealTimers()
})

describe('server/ai/ai-reads', () => {
  describe('startAiRead', () => {
    it('counts the read for the person under both limits, holding the lock while it counts', async () => {
      counted(AI_READS_PER_DAY - 1, AI_READS_SITE_PER_DAY - 1)

      await expect(startAiRead(7)).resolves.toBe('ok')

      const [strings] = prisma.$executeRaw.mock.calls[0] as [
        TemplateStringsArray,
      ]
      expect(strings.join('?')).toBe('SELECT pg_advisory_xact_lock(?)')
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.aiPageRead.count.mock.invocationCallOrder[0],
      )
      // Over the last 24 hours, the person's and then everyone's
      expect(prisma.aiPageRead.count.mock.calls).toEqual([
        [{ where: { userId: 7, createdAt: { gte: DAY_AGO } } }],
        [{ where: { createdAt: { gte: DAY_AGO } } }],
      ])
      expect(prisma.aiPageRead.create).toHaveBeenCalledWith({
        data: { userId: 7 },
        select: { id: true },
      })
    })

    it('turns the read away at the person’s limit, counting nothing', async () => {
      counted(AI_READS_PER_DAY, 0)

      await expect(startAiRead(7)).resolves.toBe('limit')

      expect(prisma.aiPageRead.create).not.toHaveBeenCalled()
    })

    it('pauses reads for everyone at the limit for everyone, counting nothing', async () => {
      counted(0, AI_READS_SITE_PER_DAY)

      await expect(startAiRead(7)).resolves.toBe('paused')

      expect(prisma.aiPageRead.create).not.toHaveBeenCalled()
      // So whoever runs Feast Planner knows why
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('AI_READS_SITE_PER_DAY'),
      )
    })
  })

  describe('deleteOldAiReads', () => {
    it('deletes the reads over a day old, which no limit counts', async () => {
      prisma.aiPageRead.deleteMany.mockResolvedValue({ count: 4 })

      await expect(deleteOldAiReads()).resolves.toEqual({ deleted: 4 })

      expect(prisma.aiPageRead.deleteMany).toHaveBeenCalledWith({
        where: { createdAt: { lt: DAY_AGO } },
      })
    })
  })
})
