/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { addItems, getPantry, removeItem } from './pantry-service'
import { PANTRY_LIMITS as LIMITS } from '@/constants'
import prismaClient from '@/lib/prisma'
import type { PlanScope } from '../household/types'
import type { PrismaClient } from '@prisma/client'

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const USER = 7
const HOUSEHOLD = 40
// The person's own pantry, and their household's
const ME: PlanScope = { name: 'me', userId: USER }
const HOME: PlanScope = {
  name: 'household',
  userId: USER,
  householdId: HOUSEHOLD,
}
const day = (date: string) => new Date(`${date}T00:00:00.000Z`)

type Row = { id: number; name: string; seenOn: Date }

// The pantry as stored, which adding and taking out change
let rows: Row[]

const stored = (name: string, seenOn = '2026-12-01'): Row => ({
  id: rows.length + 1,
  name,
  seenOn: day(seenOn),
})

// So many things, each its own
const lots = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Spice ${index + 1}`,
    seenOn: day('2026-12-01'),
  }))

// The lock a change took: its kind, and whose pantry
const lockTaken = () => {
  const [, lock, id] = prisma.$executeRaw.mock.calls[0] as unknown[]
  return [lock, id]
}

// What a query of the pantry's rows was limited to
const whereOf = (call: unknown[] | undefined) =>
  (call?.[0] as { where: Record<string, unknown> }).where

beforeEach(() => {
  mockReset(prisma)
  rows = []
  prisma.$transaction.mockImplementation((async (
    change: (tx: typeof prisma) => unknown,
  ) => change(prisma)) as never)
  prisma.pantryItem.findMany.mockImplementation((async () =>
    rows.map(row => ({ ...row }))) as never)
  prisma.pantryItem.createMany.mockImplementation((async ({
    data,
  }: {
    data: { name: string; seenOn: Date }[]
  }) => {
    for (const { name, seenOn } of data) {
      rows.push({ id: rows.length + 1, name, seenOn })
    }
    return { count: data.length }
  }) as never)
  prisma.pantryItem.updateMany.mockResolvedValue({ count: 1 })
})

describe('server/pantry/pantry-service', () => {
  describe('getPantry', () => {
    it('gives the pantry from A to Z, each thing with the list’s key and its day', async () => {
      rows = [
        { id: 1, name: 'rice', seenOn: day('2026-12-20') },
        { id: 2, name: 'Extra virgin olive oil', seenOn: day('2026-12-24') },
        { id: 3, name: 'Cumin', seenOn: day('2026-12-01') },
      ]

      await expect(getPantry(HOME)).resolves.toEqual({
        items: [
          { id: 3, name: 'Cumin', key: 'cumin', seenOn: '2026-12-01' },
          {
            id: 2,
            name: 'Extra virgin olive oil',
            key: 'olive oil',
            seenOn: '2026-12-24',
          },
          { id: 1, name: 'rice', key: 'rice', seenOn: '2026-12-20' },
        ],
        scope: 'household',
      })
    })

    it('reads the household’s pantry, or the person’s own out of one', async () => {
      await getPantry(HOME)
      await getPantry(ME)

      const [home, mine] = prisma.pantryItem.findMany.mock.calls
      expect(whereOf(home)).toEqual({ householdId: HOUSEHOLD })
      expect(whereOf(mine)).toMatchObject({ userId: USER })
      expect(whereOf(mine).householdId).toBeNull()
    })
  })

  describe('addItems', () => {
    it('takes the household pantry’s lock before reading it, and adds to it', async () => {
      await addItems(HOME, ['Rice'], '2026-12-26')

      expect(lockTaken()).toEqual([7_520_662, HOUSEHOLD])
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.pantryItem.findMany.mock.invocationCallOrder[0],
      )
      expect(whereOf(prisma.pantryItem.findMany.mock.calls[0])).toEqual({
        householdId: HOUSEHOLD,
      })
      expect(prisma.pantryItem.createMany).toHaveBeenCalledWith({
        data: [
          { householdId: HOUSEHOLD, name: 'Rice', seenOn: day('2026-12-26') },
        ],
      })
    })

    it('takes the person’s own lock for their own pantry, and adds to it', async () => {
      await addItems(ME, ['Rice'], '2026-12-26')

      expect(lockTaken()).toEqual([7_520_661, USER])
      expect(whereOf(prisma.pantryItem.findMany.mock.calls[0])).toMatchObject({
        userId: USER,
      })
      expect(prisma.pantryItem.createMany).toHaveBeenCalledWith({
        data: [{ userId: USER, name: 'Rice', seenOn: day('2026-12-26') }],
      })
    })

    it('says what it added and what was there already, with the pantry as it’s left', async () => {
      rows = [stored('Olive oil')]

      const result = await addItems(
        HOME,
        ['rice', 'cumin', 'Extra virgin olive oil'],
        '2026-12-26',
      )

      expect(result).toEqual({
        items: [
          expect.objectContaining({ name: 'Cumin', seenOn: '2026-12-26' }),
          expect.objectContaining({ name: 'Olive oil' }),
          expect.objectContaining({ name: 'Rice', key: 'rice' }),
        ],
        added: ['Rice', 'Cumin'],
        already: ['Olive oil'],
        scope: 'household',
      })
    })

    it('marks what was there already as seen that day, unless it was seen later', async () => {
      rows = [stored('Milk'), stored('Rice')]

      await addItems(HOME, ['Whole milk'], '2026-12-26')

      expect(prisma.pantryItem.updateMany).toHaveBeenCalledWith({
        where: {
          householdId: HOUSEHOLD,
          id: { in: [1] },
          seenOn: { lt: day('2026-12-26') },
        },
        data: { seenOn: day('2026-12-26') },
      })
      expect(prisma.pantryItem.createMany).not.toHaveBeenCalled()
    })

    it('adds nothing when the new things would pass the limit, and says how many more fit', async () => {
      rows = lots(LIMITS.kept - 10)
      const names = Array.from({ length: 14 }, (_, index) => `Herb ${index}`)

      await expect(
        addItems(HOME, ['Spice 1', ...names], '2026-12-26'),
      ).resolves.toEqual({
        error: 'PANTRY_FULL',
        message:
          'Your pantry has room for 10 more. Add fewer, or take some out.',
        room: 10,
      })
      expect(prisma.pantryItem.createMany).not.toHaveBeenCalled()
      expect(prisma.pantryItem.updateMany).not.toHaveBeenCalled()
    })

    it('says when the pantry is full', async () => {
      rows = lots(LIMITS.kept)

      await expect(addItems(HOME, ['Rice'], '2026-12-26')).resolves.toEqual({
        error: 'PANTRY_FULL',
        message: 'Your pantry is full (300 things). Take some out to add more.',
        room: 0,
      })
    })

    it('still marks what a full pantry has as seen', async () => {
      rows = lots(LIMITS.kept)

      await expect(
        addItems(HOME, ['Spice 1'], '2026-12-26'),
      ).resolves.toMatchObject({ added: [], already: ['Spice 1'] })
      expect(prisma.pantryItem.updateMany).toHaveBeenCalled()
    })
  })

  describe('removeItem', () => {
    it('takes something out of the pantry, in turn with adding', async () => {
      prisma.pantryItem.deleteMany.mockResolvedValue({ count: 1 })

      await expect(removeItem(HOME, 3)).resolves.toBe(true)

      expect(lockTaken()).toEqual([7_520_662, HOUSEHOLD])
      expect(prisma.pantryItem.deleteMany).toHaveBeenCalledWith({
        where: { householdId: HOUSEHOLD, id: 3 },
      })
    })

    it('says when it isn’t in that pantry, as with another kitchen’s', async () => {
      prisma.pantryItem.deleteMany.mockResolvedValue({ count: 0 })

      await expect(removeItem(ME, 3)).resolves.toBe(false)

      expect(lockTaken()).toEqual([7_520_661, USER])
      expect(whereOf(prisma.pantryItem.deleteMany.mock.calls[0])).toMatchObject(
        {
          userId: USER,
          id: 3,
        },
      )
    })
  })
})
