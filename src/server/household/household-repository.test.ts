/** @jest-environment node */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { Prisma, type PrismaClient } from '@prisma/client'
import { mockDeep, mockReset } from 'jest-mock-extended'
import {
  addInvite,
  addMember,
  changeHousehold,
  countSentBy,
  createHousehold,
  declineInvitationTo,
  deleteExpired,
  findHouseholdOf,
  findInvitationTo,
  findInvitationsTo,
  findUserIdsByEmail,
  movePantryIn,
  readHousehold,
  renewInvite,
} from './household-repository'
import prismaClient from '@/lib/prisma'

jest.mock('server-only', () => ({}))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const NOW = new Date('2026-10-24T12:00:00.000Z')

// The SQL a raw query ran, with ? for each value, and the values
function ranSql(raw: { mock: { calls: unknown[][] } }, call = 0) {
  const [strings, ...values] = raw.mock.calls[call] as [
    TemplateStringsArray,
    ...unknown[],
  ]
  return { sql: strings.join('?').replaceAll(/\s+/g, ' ').trim(), values }
}

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '6.19.3',
  })

beforeEach(() => {
  mockReset(prisma)
  prisma.$transaction.mockImplementation((async (
    change: (tx: typeof prisma) => unknown,
  ) => change(prisma)) as never)
})

describe('server/household/household-repository', () => {
  describe('changeHousehold', () => {
    it('takes the household’s lock in its transaction before changing it', async () => {
      const change = jest.fn().mockResolvedValue('changed')

      await expect(changeHousehold(40, change)).resolves.toBe('changed')

      const { sql, values } = ranSql(prisma.$executeRaw)
      expect(sql).toBe('SELECT pg_advisory_xact_lock(?::int, ?::int)')
      expect(values).toEqual([expect.any(Number), 40])
      expect(change).toHaveBeenCalledWith(prisma)
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        change.mock.invocationCallOrder[0],
      )
    })
  })

  describe('readHousehold', () => {
    it('takes the household’s lock, shared with other reads, in its transaction before reading', async () => {
      const read = jest.fn().mockResolvedValue('read')

      await expect(readHousehold(40, read)).resolves.toBe('read')

      const { sql, values } = ranSql(prisma.$executeRaw)
      expect(sql).toBe('SELECT pg_advisory_xact_lock_shared(?::int, ?::int)')
      expect(values).toEqual([expect.any(Number), 40])
      expect(read).toHaveBeenCalledWith(prisma)
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        read.mock.invocationCallOrder[0],
      )
    })

    it('takes the same lock as changes do', async () => {
      await changeHousehold(40, jest.fn())
      await readHousehold(40, jest.fn())

      const change = ranSql(prisma.$executeRaw, 0)
      const read = ranSql(prisma.$executeRaw, 1)
      expect(read.values).toEqual(change.values)
    })
  })

  describe('createHousehold', () => {
    it('makes the household with its maker as its first member', async () => {
      prisma.household.create.mockResolvedValue({ id: 40 } as never)

      await expect(createHousehold(7, 'Home')).resolves.toEqual({ id: 40 })

      expect(prisma.household.create).toHaveBeenCalledWith({
        data: { name: 'Home', members: { create: { userId: 7 } } },
        select: { id: true },
      })
    })

    it('moves its maker’s pantry into it, in the same transaction', async () => {
      const tx = mockDeep<PrismaClient>()
      prisma.$transaction.mockImplementation((async (
        change: (db: typeof tx) => unknown,
      ) => change(tx)) as never)
      tx.household.create.mockResolvedValue({ id: 40 } as never)

      await expect(createHousehold(7, 'Home')).resolves.toEqual({ id: 40 })

      expect(tx.household.create).toHaveBeenCalled()
      const { sql, values } = ranSql(tx.$executeRaw, 2)
      expect(sql).toMatch(/^UPDATE "PantryItem"/)
      expect(values).toEqual([40, 7, 40])
      expect(tx.household.create.mock.invocationCallOrder[0]).toBeLessThan(
        tx.$executeRaw.mock.invocationCallOrder[0],
      )
      expect(prisma.household.create).not.toHaveBeenCalled()
    })

    it('makes none for someone in a household already', async () => {
      prisma.household.create.mockRejectedValue(uniqueViolation())

      await expect(createHousehold(7, '')).resolves.toBeUndefined()
    })

    it('lets other failures through', async () => {
      prisma.household.create.mockRejectedValue(new Error('database gone'))

      await expect(createHousehold(7, '')).rejects.toThrow('database gone')
    })
  })

  describe('movePantryIn', () => {
    it('moves the person’s own pantry into the household, only when the household has none', async () => {
      await movePantryIn(7, 40, prisma)

      // In turn with adds to their pantry and the household's, which take
      // these locks
      expect(ranSql(prisma.$executeRaw, 0)).toEqual({
        sql: 'SELECT pg_advisory_xact_lock(?::int, ?::int)',
        values: [7_520_661, 7],
      })
      expect(ranSql(prisma.$executeRaw, 1)).toEqual({
        sql: 'SELECT pg_advisory_xact_lock(?::int, ?::int)',
        values: [7_520_662, 40],
      })
      const { sql, values } = ranSql(prisma.$executeRaw, 2)
      // A household with a pantry keeps it, and the person's stays theirs,
      // for if they leave
      expect(sql).toBe(
        'UPDATE "PantryItem" SET "userId" = NULL, "householdId" = ? WHERE "userId" = ? AND NOT EXISTS ( SELECT 1 FROM "PantryItem" WHERE "householdId" = ?)',
      )
      expect(values).toEqual([40, 7, 40])
    })

    it('moves the swaps they keep on their own test, only into a household that keeps none', async () => {
      await movePantryIn(7, 40, prisma)

      // Under the same locks, whatever either pantry holds
      expect(ranSql(prisma.$executeRaw, 3)).toEqual({
        sql: 'UPDATE "PersonalSwap" SET "userId" = NULL, "householdId" = ? WHERE "userId" = ? AND NOT EXISTS ( SELECT 1 FROM "PersonalSwap" WHERE "householdId" = ?)',
        values: [40, 7, 40],
      })
    })
  })

  describe('addMember', () => {
    it('adds someone, skipping rather than failing when they’re in a household', async () => {
      prisma.householdMember.createMany.mockResolvedValue({ count: 1 })

      await expect(addMember(40, 9, prisma)).resolves.toBe(true)

      expect(prisma.householdMember.createMany).toHaveBeenCalledWith({
        data: [{ householdId: 40, userId: 9 }],
        skipDuplicates: true,
      })
    })

    it('says when they were in one already', async () => {
      prisma.householdMember.createMany.mockResolvedValue({ count: 0 })

      await expect(addMember(40, 9, prisma)).resolves.toBe(false)
    })
  })

  describe('findHouseholdOf', () => {
    it('reads the members in the order they joined, and only invitations waiting', async () => {
      prisma.household.findFirst.mockResolvedValue(undefined as never)

      await expect(findHouseholdOf(7, NOW)).resolves.toBeUndefined()

      const [{ where, select }] = prisma.household.findFirst.mock.calls[0] as [
        Prisma.HouseholdFindFirstArgs & {
          select: { members: { orderBy: unknown }; invites: { where: unknown } }
        },
      ]
      expect(where).toEqual({ members: { some: { userId: 7 } } })
      expect(select.members.orderBy).toEqual({ id: 'asc' })
      expect(select.invites.where).toEqual({ expiresAt: { gt: NOW } })
    })
  })

  describe('deleteExpired', () => {
    it('deletes the household’s expired invitations, and every old count of them', async () => {
      const dayAgo = new Date(NOW.getTime() - 86_400_000)

      await deleteExpired(40, NOW, dayAgo, prisma)

      expect(prisma.householdInvite.deleteMany).toHaveBeenCalledWith({
        where: { householdId: 40, expiresAt: { lte: NOW } },
      })
      // Including those of households since deleted, which nothing else
      // would delete
      expect(prisma.householdInviteSent.deleteMany).toHaveBeenCalledWith({
        where: { createdAt: { lt: dayAgo } },
      })
    })
  })

  describe('addInvite', () => {
    it('counts the invitation for the household and for whoever sent it', async () => {
      const invite = {
        householdId: 40,
        email: 'pat@example.com',
        invitedById: 7,
        expiresAt: new Date('2026-11-07T12:00:00.000Z'),
      }

      await addInvite(invite, prisma)

      expect(prisma.householdInvite.create).toHaveBeenCalledWith({
        data: invite,
        select: { id: true },
      })
      expect(prisma.householdInviteSent.create).toHaveBeenCalledWith({
        data: { householdId: 40, invitedById: 7 },
        select: { id: true },
      })
    })
  })

  describe('countSentBy', () => {
    it('counts the invitations someone made, in any household', async () => {
      const dayAgo = new Date(NOW.getTime() - 86_400_000)
      prisma.householdInviteSent.count.mockResolvedValue(3)

      await expect(countSentBy(7, dayAgo, prisma)).resolves.toBe(3)

      expect(prisma.householdInviteSent.count).toHaveBeenCalledWith({
        where: { invitedById: 7, createdAt: { gte: dayAgo } },
      })
    })

    it('keeps the counts once their household is deleted, so leaving doesn’t start them again', () => {
      const migration = readFileSync(
        path.resolve(
          'prisma/migrations/20261024215257_add_households/migration.sql',
        ),
        'utf8',
      )
      const foreignKey = (name: string) =>
        migration
          .split('\n')
          .find(line => line.includes(`CONSTRAINT "${name}"`))

      expect(foreignKey('HouseholdInviteSent_householdId_fkey')).toContain(
        'ON DELETE SET NULL',
      )
      expect(foreignKey('HouseholdInviteSent_invitedById_fkey')).toContain(
        'REFERENCES "User"("id")',
      )
    })
  })

  describe('renewInvite', () => {
    it('renews only an invitation still waiting for the address', async () => {
      const expiresAt = new Date('2026-11-07T12:00:00.000Z')
      prisma.householdInvite.updateMany.mockResolvedValue({ count: 1 })

      await expect(
        renewInvite(40, 'pat@example.com', NOW, expiresAt, prisma),
      ).resolves.toBe(true)

      expect(prisma.householdInvite.updateMany).toHaveBeenCalledWith({
        where: {
          householdId: 40,
          email: 'pat@example.com',
          expiresAt: { gt: NOW },
        },
        data: { expiresAt },
      })
    })
  })

  describe('findInvitationsTo', () => {
    it('reads only who sent them and the household’s name', async () => {
      prisma.householdInvite.findMany.mockResolvedValue([])

      await findInvitationsTo('pat@example.com', NOW)

      expect(prisma.householdInvite.findMany).toHaveBeenCalledWith({
        where: {
          email: 'pat@example.com',
          expiresAt: { gt: NOW },
          // Not those they declined, which the household still sees
          // eslint-disable-next-line unicorn/no-null -- an empty column, to Prisma
          declinedAt: null,
        },
        orderBy: { id: 'asc' },
        select: {
          id: true,
          expiresAt: true,
          invitedBy: { select: { name: true } },
          household: { select: { name: true } },
        },
      })
    })
  })

  describe('findInvitationTo', () => {
    it('finds an invitation the address hasn’t declined', async () => {
      prisma.householdInvite.findFirst.mockResolvedValue({
        householdId: 40,
      } as never)

      await expect(
        findInvitationTo(70, 'pat@example.com', NOW),
      ).resolves.toEqual({ householdId: 40 })

      expect(prisma.householdInvite.findFirst).toHaveBeenCalledWith({
        where: {
          id: 70,
          email: 'pat@example.com',
          expiresAt: { gt: NOW },
          // eslint-disable-next-line unicorn/no-null -- an empty column, to Prisma
          declinedAt: null,
        },
        select: { householdId: true },
      })
    })
  })

  describe('declineInvitationTo', () => {
    it('marks it declined, keeping it for the household, rather than deleting it', async () => {
      prisma.householdInvite.updateMany.mockResolvedValue({ count: 1 })

      await expect(
        declineInvitationTo(70, 'pat@example.com', NOW),
      ).resolves.toBe(true)

      expect(prisma.householdInvite.updateMany).toHaveBeenCalledWith({
        where: {
          id: 70,
          email: 'pat@example.com',
          expiresAt: { gt: NOW },
          // eslint-disable-next-line unicorn/no-null -- an empty column, to Prisma
          declinedAt: null,
        },
        data: { declinedAt: NOW },
      })
      expect(prisma.householdInvite.deleteMany).not.toHaveBeenCalled()
    })

    it('says when it isn’t there, or was declined already', async () => {
      prisma.householdInvite.updateMany.mockResolvedValue({ count: 0 })

      await expect(
        declineInvitationTo(70, 'pat@example.com', NOW),
      ).resolves.toBe(false)
    })
  })

  describe('findUserIdsByEmail', () => {
    it('finds the accounts at the address in lower case, without wildcards', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 9 }] as never)

      await expect(findUserIdsByEmail('pat_doe@example.com')).resolves.toEqual([
        9,
      ])

      const { sql, values } = ranSql(prisma.$queryRaw)
      expect(sql).toBe('SELECT "id" FROM "User" WHERE lower("email") = ?')
      expect(values).toEqual(['pat_doe@example.com'])
    })
  })
})
