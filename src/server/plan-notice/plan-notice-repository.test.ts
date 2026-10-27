/** @jest-environment node */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { mockDeep, mockReset } from 'jest-mock-extended'
import {
  createNotice,
  deleteNoticesOf,
  deleteOldNotices,
  findLatestFrom,
  findMembers,
  findNotices,
  findPlanNotices,
  findRecipeTitles,
  markSeen,
  readClock,
  setPlanNotices,
  updateUnseenMeals,
} from './plan-notice-repository'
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

const NOW = new Date('2026-10-26T12:00:00.000Z')
const TWO_WEEKS_AGO = new Date('2026-10-12T12:00:00.000Z')
const NEWEST_FIRST = [{ updatedAt: 'desc' }, { id: 'desc' }]
const DINNER = [{ date: '2026-10-26', slot: 'dinner', title: 'Chicken Tacos' }]
// Not seen yet
// eslint-disable-next-line unicorn/no-null -- an empty column, to Prisma
const UNSEEN = { seenAt: null }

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

describe('server/plan-notice/plan-notice-repository', () => {
  it('reads the household’s members with whether each is told', async () => {
    prisma.householdMember.findMany.mockResolvedValue([])

    await findMembers(40, prisma)

    expect(prisma.householdMember.findMany).toHaveBeenCalledWith({
      where: { householdId: 40 },
      select: {
        userId: true,
        user: { select: { name: true, planNotices: true } },
      },
    })
  })

  it('reads recipes’ titles by id', async () => {
    prisma.recipe.findMany.mockResolvedValue([
      { id: 10, title: 'Chicken Tacos' },
    ] as never)

    const titles = await findRecipeTitles([10, 99], prisma)

    expect(titles).toEqual(new Map([[10, 'Chicken Tacos']]))
    expect(prisma.recipe.findMany).toHaveBeenCalledWith({
      where: { id: { in: [10, 99] } },
      select: { id: true, title: true },
    })
  })

  it('finds the newest notice to someone from a planner, seen or not', async () => {
    prisma.planNotice.findFirst.mockResolvedValue(undefined as never)

    await expect(findLatestFrom(1, 40, 2, prisma)).resolves.toBeUndefined()

    expect(prisma.planNotice.findFirst).toHaveBeenCalledWith({
      where: { userId: 1, householdId: 40, actorId: 2 },
      orderBy: NEWEST_FIRST,
      select: { id: true, meals: true, seenAt: true, updatedAt: true },
    })
  })

  it('makes a notice changed when it was made', async () => {
    const notice = {
      userId: 1,
      householdId: 40,
      actorId: 2,
      actorName: 'Sam',
      meals: DINNER as never,
    }

    await createNotice(notice, NOW, prisma)

    expect(prisma.planNotice.create).toHaveBeenCalledWith({
      data: { ...notice, createdAt: NOW, updatedAt: NOW },
      select: { id: true },
    })
  })

  it('moves a notice on when dishes are added to it, while it’s unseen', async () => {
    prisma.planNotice.updateMany.mockResolvedValue({ count: 1 })

    await expect(
      updateUnseenMeals(5, DINNER as never, NOW, prisma),
    ).resolves.toBe(true)

    expect(prisma.planNotice.updateMany).toHaveBeenCalledWith({
      where: { id: 5, ...UNSEEN },
      data: { meals: DINNER, updatedAt: NOW },
    })
  })

  it('leaves a notice seen since it was read as it was seen', async () => {
    prisma.planNotice.updateMany.mockResolvedValue({ count: 0 })

    await expect(
      updateUnseenMeals(5, DINNER as never, NOW, prisma),
    ).resolves.toBe(false)
  })

  it('reads the time by the database’s clock, as of when it’s asked', async () => {
    prisma.$queryRaw.mockResolvedValue([{ now: NOW }])

    await expect(readClock(prisma)).resolves.toBe(NOW)

    const { sql, values } = ranSql(prisma.$queryRaw)
    expect(sql).toBe('SELECT clock_timestamp() AS now')
    expect(values).toEqual([])
  })

  it('deletes someone’s notices over 14 days old, and past their newest 30', async () => {
    prisma.planNotice.findMany.mockResolvedValue([
      { id: 3 },
      { id: 2 },
    ] as never)

    await deleteOldNotices(1, TWO_WEEKS_AGO, 30, prisma)

    expect(prisma.planNotice.deleteMany).toHaveBeenNthCalledWith(1, {
      where: { userId: 1, updatedAt: { lt: TWO_WEEKS_AGO } },
    })
    expect(prisma.planNotice.findMany).toHaveBeenCalledWith({
      where: { userId: 1 },
      orderBy: NEWEST_FIRST,
      skip: 30,
      select: { id: true },
    })
    expect(prisma.planNotice.deleteMany).toHaveBeenNthCalledWith(2, {
      where: { id: { in: [3, 2] } },
    })
  })

  it('deletes no more when someone has 30 or fewer', async () => {
    prisma.planNotice.findMany.mockResolvedValue([])

    await deleteOldNotices(1, TWO_WEEKS_AGO, 30)

    expect(prisma.planNotice.deleteMany).toHaveBeenCalledTimes(1)
  })

  it('reads only someone’s notices about a household, while they’re in it', async () => {
    prisma.planNotice.findMany.mockResolvedValue([])

    await findNotices(1, 40, TWO_WEEKS_AGO, 30, prisma)

    expect(prisma.planNotice.findMany).toHaveBeenCalledWith({
      where: {
        userId: 1,
        householdId: 40,
        updatedAt: { gte: TWO_WEEKS_AGO },
        household: { members: { some: { userId: 1 } } },
      },
      orderBy: NEWEST_FIRST,
      take: 30,
      select: {
        id: true,
        actorName: true,
        meals: true,
        seenAt: true,
        updatedAt: true,
      },
    })
  })

  it('marks seen only the person’s notices not seen yet and changed before they were read', async () => {
    const at = new Date('2026-10-26T11:59:00.000Z')

    await markSeen(1, [5, 6], at, NOW)

    expect(prisma.planNotice.updateMany).toHaveBeenCalledWith({
      where: {
        id: { in: [5, 6] },
        userId: 1,
        ...UNSEEN,
        // One changed at the same moment may have changed after
        updatedAt: { lt: at },
      },
      data: { seenAt: NOW },
    })
  })

  it('deletes someone’s notices about a household they leave, and only theirs', async () => {
    await deleteNoticesOf(1, 40, prisma)

    expect(prisma.planNotice.deleteMany).toHaveBeenCalledWith({
      where: { userId: 1, householdId: 40 },
    })
  })

  describe('the switch', () => {
    it('says whether someone is told, as a new account is when it can’t say', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        planNotices: false,
      } as never)
      await expect(findPlanNotices(1)).resolves.toBe(false)

      prisma.user.findUnique.mockResolvedValueOnce(undefined as never)
      await expect(findPlanNotices(1)).resolves.toBe(true)
    })

    it('changes only the switch, not when they last signed in', async () => {
      await setPlanNotices(1, false)

      const { sql, values } = ranSql(prisma.$executeRaw)
      expect(sql).toBe('UPDATE "User" SET "planNotices" = ? WHERE "id" = ?')
      expect(values).toEqual([false, 1])
      expect(prisma.user.update).not.toHaveBeenCalled()
    })
  })

  it('deletes notices with their household or the person they’re for, and keeps those of a planner who’s gone', () => {
    const migration = readFileSync(
      path.resolve(
        'prisma/migrations/20261026120000_add_plan_notices/migration.sql',
      ),
      'utf8',
    )
    const foreignKey = (name: string) =>
      migration.split('\n').find(line => line.includes(`CONSTRAINT "${name}"`))

    expect(foreignKey('PlanNotice_householdId_fkey')).toContain(
      'ON DELETE CASCADE',
    )
    expect(foreignKey('PlanNotice_userId_fkey')).toContain('ON DELETE CASCADE')
    expect(foreignKey('PlanNotice_actorId_fkey')).toContain(
      'ON DELETE SET NULL',
    )
    expect(migration).toContain('"planNotices" BOOLEAN NOT NULL DEFAULT true')
  })
})
