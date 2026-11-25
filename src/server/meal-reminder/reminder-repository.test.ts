/** @jest-environment node */
import { Prisma, type PrismaClient } from '@prisma/client'
import { mockDeep, mockReset } from 'jest-mock-extended'
import { ownedBy } from '../household/plan-scope'
import { NOT_COOKED } from '../meal-plan/meal-plan-repository'
import {
  claim,
  deleteReminder,
  findDishes,
  findDue,
  findTimeZones,
  saveReminder,
} from './reminder-repository'
import prismaClient from '@/lib/prisma'

jest.mock('server-only', () => ({}))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const CHICAGO = 'America/Chicago'
const TOKYO = 'Asia/Tokyo'

// The SQL a raw query ran, with ? for each value, and the values, with the
// lists in it written out
function ranSql(raw: { mock: { calls: unknown[][] } }) {
  const [strings, ...values] = raw.mock.calls[0] as [
    TemplateStringsArray,
    ...unknown[],
  ]
  const query = Prisma.sql(strings, ...values)
  return {
    sql: query.sql.replaceAll(/\s+/g, ' ').trim(),
    values: query.values,
  }
}

beforeEach(() => {
  mockReset(prisma)
  prisma.$queryRaw.mockResolvedValue([] as never)
})

describe('server/meal-reminder/reminder-repository', () => {
  describe('saveReminder', () => {
    it('turns the reminder on, or changes its hour and zone, keeping the day it was last sent', async () => {
      await saveReminder(7, 8, 'America/Chicago')

      expect(prisma.mealReminder.upsert).toHaveBeenCalledWith({
        where: { userId: 7 },
        create: { userId: 7, hour: 8, timeZone: 'America/Chicago' },
        update: { hour: 8, timeZone: 'America/Chicago' },
        select: { userId: true },
      })
    })
  })

  describe('deleteReminder', () => {
    it('forgets only the person’s reminder, if they have one', async () => {
      await deleteReminder(7)

      expect(prisma.mealReminder.deleteMany).toHaveBeenCalledWith({
        where: { userId: 7 },
      })
    })
  })

  describe('findTimeZones', () => {
    it('finds each time zone people are in once, up to a bound', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { timeZone: 'America/Chicago' },
        { timeZone: 'Europe/London' },
      ] as never)

      await expect(findTimeZones()).resolves.toEqual([
        'America/Chicago',
        'Europe/London',
      ])

      const { sql, values } = ranSql(prisma.$queryRaw)
      expect(sql).toBe(
        'SELECT DISTINCT "timeZone" FROM "MealReminder" ORDER BY "timeZone" LIMIT ?',
      )
      expect(values).toEqual([1000])
    })
  })

  describe('findDue', () => {
    it('finds the next reminders at the hours due in each zone, not yet sent for the day there', async () => {
      const due = [
        { userId: 9, today: '2026-03-08', timeZone: 'America/Chicago' },
      ]
      prisma.$queryRaw.mockResolvedValue(due as never)

      await expect(
        findDue(
          [
            { timeZone: 'America/Chicago', hours: [2, 3], today: '2026-03-08' },
            { timeZone: 'Europe/London', hours: [14], today: '2026-03-08' },
          ],
          4,
          100,
        ),
      ).resolves.toEqual(due)

      const { sql, values } = ranSql(prisma.$queryRaw)
      expect(sql).toBe(
        [
          'SELECT r."userId", d."today", r."timeZone" FROM "MealReminder" r',
          'JOIN (VALUES (?, ?::int, ?),(?, ?::int, ?),(?, ?::int, ?)) AS d("timeZone", "hour", "today")',
          'ON r."timeZone" = d."timeZone" AND r."hour" = d."hour"',
          'WHERE (r."lastSentOn" IS NULL OR r."lastSentOn" < d."today"::date)',
          'AND r."userId" > ? ORDER BY r."userId" LIMIT ?',
        ].join(' '),
      )
      expect(values).toEqual(
        [
          ['America/Chicago', 2, '2026-03-08'],
          ['America/Chicago', 3, '2026-03-08'],
          ['Europe/London', 14, '2026-03-08'],
          [4, 100],
        ].flat(),
      )
    })
  })

  describe('claim', () => {
    it('marks each reminder sent for its day only if it wasn’t already, giving those it marked', async () => {
      const chicago = { userId: 9, today: '2026-06-10', timeZone: CHICAGO }
      prisma.$queryRaw.mockResolvedValue([chicago] as never)

      await expect(
        claim([chicago, { userId: 12, today: '2026-06-11', timeZone: TOKYO }]),
      ).resolves.toEqual([chicago])

      const { sql, values } = ranSql(prisma.$queryRaw)
      expect(sql).toBe(
        [
          'UPDATE "MealReminder" r SET "lastSentOn" = d."today"::date',
          'FROM (VALUES (?::int, ?),(?::int, ?)) AS d("userId", "today")',
          'WHERE r."userId" = d."userId"',
          'AND (r."lastSentOn" IS NULL OR r."lastSentOn" < d."today"::date)',
          'RETURNING r."userId", d."today", r."timeZone"',
        ].join(' '),
      )
      expect(values).toEqual([9, '2026-06-10', 12, '2026-06-11'])
    })
  })

  describe('findDishes', () => {
    it('reads everyone’s dishes for their day at once, on their plans, from their library, not cooked', async () => {
      await findDishes([
        {
          userId: 7,
          today: '2026-06-10',
          timeZone: CHICAGO,
          householdId: 3,
          memberIds: [7, 8],
        },
        { userId: 9, today: '2026-06-11', timeZone: TOKYO, memberIds: [9] },
      ])

      expect(prisma.plannedMeal.findMany).toHaveBeenCalledTimes(1)
      expect(prisma.plannedMeal.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            {
              ...NOT_COOKED,
              date: new Date('2026-06-10T00:00:00Z'),
              OR: [ownedBy({ name: 'me', userId: 7 }), { householdId: 3 }],
              recipe: { savedBy: { some: { id: { in: [7, 8] } } } },
            },
            {
              ...NOT_COOKED,
              date: new Date('2026-06-11T00:00:00Z'),
              OR: [ownedBy({ name: 'me', userId: 9 })],
              recipe: { savedBy: { some: { id: { in: [9] } } } },
            },
          ],
        },
        // Each meal's main dish first, then the rest as they were planned
        orderBy: [{ slot: 'asc' }, { main: 'desc' }, { id: 'asc' }],
        select: {
          userId: true,
          householdId: true,
          date: true,
          slot: true,
          recipe: { select: { title: true } },
        },
        take: 100,
      })
    })
  })
})
