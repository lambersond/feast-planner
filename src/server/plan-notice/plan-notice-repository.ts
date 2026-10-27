import 'server-only'
import prisma from '@/lib/prisma'
import type { PlanNoticeMeal } from '@/schemas/household-schema'
import type { Prisma } from '@prisma/client'

/** Where notices are read and written: the database, or a transaction in it. */
export type Db = Prisma.TransactionClient

// The newest first, as the bell lists them
const NEWEST_FIRST: Prisma.PlanNoticeOrderByWithRelationInput[] = [
  { updatedAt: 'desc' },
  { id: 'desc' },
]

// Not seen yet
// eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
const UNSEEN = { seenAt: null }

const noticeFields = {
  id: true,
  actorName: true,
  meals: true,
  seenAt: true,
  updatedAt: true,
} satisfies Prisma.PlanNoticeSelect

export type PlanNoticeRow = Prisma.PlanNoticeGetPayload<{
  select: typeof noticeFields
}>

export type NewPlanNotice = {
  userId: number
  householdId: number
  actorId: number
  actorName: string
  meals: PlanNoticeMeal[]
}

/**
 * The time by the database's clock, which every server writing or reading
 * notices shares, so one's time can be set against another's.
 */
export async function readClock(db: Db = prisma) {
  const [{ now }] = await db.$queryRaw<[{ now: Date }]>`
    SELECT clock_timestamp() AS now`
  return now
}

/**
 * A household's members, with their names and whether they're told when
 * someone plans meals for it.
 */
export function findMembers(householdId: number, db: Db = prisma) {
  return db.householdMember.findMany({
    where: { householdId },
    select: {
      userId: true,
      user: { select: { name: true, planNotices: true } },
    },
  })
}

/** The titles of these recipes, by id. */
export async function findRecipeTitles(recipeIds: number[], db: Db = prisma) {
  const recipes = await db.recipe.findMany({
    where: { id: { in: recipeIds } },
    select: { id: true, title: true },
  })
  return new Map(recipes.map(recipe => [recipe.id, recipe.title]))
}

/**
 * The newest notice someone has from a member of their household about its
 * plan, if they have one.
 */
export async function findLatestFrom(
  userId: number,
  householdId: number,
  actorId: number,
  db: Db = prisma,
) {
  const notice = await db.planNotice.findFirst({
    where: { userId, householdId, actorId },
    orderBy: NEWEST_FIRST,
    select: { id: true, meals: true, seenAt: true, updatedAt: true },
  })
  return notice ?? undefined
}

export async function createNotice(
  notice: NewPlanNotice,
  now: Date,
  db: Db = prisma,
) {
  await db.planNotice.create({
    data: { ...notice, createdAt: now, updatedAt: now },
    select: { id: true },
  })
}

/**
 * Gives a notice its dishes, as it is when they were added, unless it's
 * been seen since it was read: what was seen stays as it was. Whether it
 * was still unseen.
 */
export async function updateUnseenMeals(
  id: number,
  meals: PlanNoticeMeal[],
  now: Date,
  db: Db = prisma,
) {
  const { count } = await db.planNotice.updateMany({
    where: { id, ...UNSEEN },
    data: { meals, updatedAt: now },
  })
  return count > 0
}

/**
 * Deletes someone's notices that dishes were last added to before
 * `keptAfter`, and those past their `keep` newest.
 */
export async function deleteOldNotices(
  userId: number,
  keptAfter: Date,
  keep: number,
  db: Db = prisma,
) {
  await db.planNotice.deleteMany({
    where: { userId, updatedAt: { lt: keptAfter } },
  })
  const older = await db.planNotice.findMany({
    where: { userId },
    orderBy: NEWEST_FIRST,
    skip: keep,
    select: { id: true },
  })
  if (older.length > 0) {
    await db.planNotice.deleteMany({
      where: { id: { in: older.map(notice => notice.id) } },
    })
  }
}

/**
 * Someone's newest notices about a household, changed since `since`, while
 * they're in it.
 */
export function findNotices(
  userId: number,
  householdId: number,
  since: Date,
  take: number,
  db: Db = prisma,
) {
  return db.planNotice.findMany({
    where: {
      userId,
      householdId,
      updatedAt: { gte: since },
      household: { members: { some: { userId } } },
    },
    orderBy: NEWEST_FIRST,
    take,
    select: noticeFields,
  })
}

/**
 * Marks these of someone's notices seen, of those not seen yet and changed
 * before `at`: one changed at the same moment may have changed after it.
 */
export async function markSeen(
  userId: number,
  ids: number[],
  at: Date,
  now: Date,
) {
  await prisma.planNotice.updateMany({
    where: {
      id: { in: ids },
      userId,
      ...UNSEEN,
      updatedAt: { lt: at },
    },
    data: { seenAt: now },
  })
}

/** Deletes someone's notices about a household, as when they leave it. */
export async function deleteNoticesOf(
  userId: number,
  householdId: number,
  db: Db,
) {
  await db.planNotice.deleteMany({ where: { userId, householdId } })
}

/** Whether someone is told when someone plans meals for their household. */
export async function findPlanNotices(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { planNotices: true },
  })
  // As a new account has it
  return user?.planNotices ?? true
}

/**
 * Turns being told when someone plans meals on or off for someone. Written
 * in SQL, as Prisma moves the time they last signed in on any change to
 * their account.
 */
export async function setPlanNotices(userId: number, on: boolean) {
  await prisma.$executeRaw`
    UPDATE "User" SET "planNotices" = ${on} WHERE "id" = ${userId}`
}
