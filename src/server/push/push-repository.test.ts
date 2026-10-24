/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { forgetDevice, saveDevice } from './push-repository'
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

const DEVICE = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
  keys: { p256dh: 'BPublicKey', auth: 'authSecret' },
}

beforeEach(() => {
  mockReset(prisma)
  prisma.$transaction.mockImplementation((async (
    save: (tx: typeof prisma) => unknown,
  ) => save(prisma)) as never)
  prisma.pushDevice.findMany.mockResolvedValue([])
})

describe('server/push/push-repository', () => {
  describe('saveDevice', () => {
    it('saves the device for the person, in place of any with its endpoint, as their newest', async () => {
      await saveDevice(7, DEVICE, 10)

      expect(prisma.pushDevice.upsert).toHaveBeenCalledWith({
        where: { endpoint: DEVICE.endpoint },
        create: {
          userId: 7,
          endpoint: DEVICE.endpoint,
          p256dh: 'BPublicKey',
          auth: 'authSecret',
        },
        // Moved to whoever saved it last, on a browser people share
        update: {
          userId: 7,
          p256dh: 'BPublicKey',
          auth: 'authSecret',
          createdAt: expect.any(Date),
        },
        select: { id: true },
      })
    })

    it('takes the person’s lock before saving, so devices saved at once keep to the limit', async () => {
      await saveDevice(7, DEVICE, 10)

      const [strings, ...values] = prisma.$executeRaw.mock.calls[0] as [
        TemplateStringsArray,
        ...unknown[],
      ]
      expect(strings.join('?')).toBe(
        'SELECT pg_advisory_xact_lock(?::int, ?::int)',
      )
      expect(values).toEqual([expect.any(Number), 7])
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.pushDevice.upsert.mock.invocationCallOrder[0],
      )
    })

    it('forgets the person’s oldest devices past the limit', async () => {
      prisma.pushDevice.findMany.mockResolvedValue([
        { id: 3 },
        { id: 1 },
      ] as never)

      await saveDevice(7, DEVICE, 10)

      expect(prisma.pushDevice.findMany).toHaveBeenCalledWith({
        where: { userId: 7 },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: 10,
        select: { id: true },
      })
      expect(prisma.pushDevice.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: [3, 1] } },
      })
    })

    it('forgets none within the limit', async () => {
      await saveDevice(7, DEVICE, 10)

      expect(prisma.pushDevice.deleteMany).not.toHaveBeenCalled()
    })
  })

  describe('forgetDevice', () => {
    it('forgets only the person’s own device', async () => {
      await forgetDevice(7, DEVICE.endpoint)

      expect(prisma.pushDevice.deleteMany).toHaveBeenCalledWith({
        where: { userId: 7, endpoint: DEVICE.endpoint },
      })
    })
  })
})
