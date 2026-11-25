import 'server-only'
import { Prisma } from '@prisma/client'
import { toStoredDate } from '../calendar-day'
import { ownedBy } from '../household/plan-scope'
import { MAIN_FIRST, NOT_COOKED } from '../meal-plan/meal-plan-repository'
import { savedByAny } from '../recipe/recipe-access'
import prisma from '@/lib/prisma'
import type { DueHours, DueReminder, RemindedPerson } from './types'
import type { PlanScope } from '../household/types'

// Far more than there are, so a run can't read without end
const MAX_TIME_ZONES = 1000

// Far more dishes than anyone plans for a day
const MAX_DISHES_EACH = 50

/** Someone's reminder, while it's on. */
export async function findReminder(userId: number) {
  const reminder = await prisma.mealReminder.findUnique({
    where: { userId },
    select: { hour: true, timeZone: true },
  })
  return reminder ?? undefined
}

/**
 * Turns someone's reminder on, or changes when it comes. The day it was
 * last sent stays, so changing the hour never sends it twice in a day.
 */
export async function saveReminder(
  userId: number,
  hour: number,
  timeZone: string,
) {
  await prisma.mealReminder.upsert({
    where: { userId },
    create: { userId, hour, timeZone },
    update: { hour, timeZone },
    select: { userId: true },
  })
}

/**
 * Turns someone's reminder off, forgetting it, with the day it was last
 * sent: turned on again that day for a later hour, it comes again.
 */
export async function deleteReminder(userId: number) {
  await prisma.mealReminder.deleteMany({ where: { userId } })
}

/** The time zones of everyone with a reminder. */
export async function findTimeZones() {
  const zones = await prisma.$queryRaw<{ timeZone: string }[]>`
    SELECT DISTINCT "timeZone" FROM "MealReminder"
    ORDER BY "timeZone" LIMIT ${MAX_TIME_ZONES}`
  return zones.map(zone => zone.timeZone)
}

/**
 * The next `take` reminders due, after the person `after`, by id: those at
 * the hours due in their time zone, not yet sent for their day there.
 */
export function findDue(due: DueHours[], after: number, take: number) {
  const hours = due.flatMap(({ timeZone, hours: dueHours, today }) =>
    dueHours.map(hour => Prisma.sql`(${timeZone}, ${hour}::int, ${today})`),
  )
  return prisma.$queryRaw<DueReminder[]>`
    SELECT r."userId", d."today", r."timeZone"
    FROM "MealReminder" r
    JOIN (VALUES ${Prisma.join(hours)}) AS d("timeZone", "hour", "today")
      ON r."timeZone" = d."timeZone" AND r."hour" = d."hour"
    WHERE (r."lastSentOn" IS NULL OR r."lastSentOn" < d."today"::date)
      AND r."userId" > ${after}
    ORDER BY r."userId"
    LIMIT ${take}`
}

/**
 * Marks these reminders sent for their day, before they're sent, giving
 * those it marked. One already sent that day, as by a run that overlapped
 * this one, isn't marked again, so it's never sent twice. Each is marked
 * once its row is free, after any other run's mark, and checked again then.
 */
export function claim(due: DueReminder[]) {
  const days = due.map(
    ({ userId, today }) => Prisma.sql`(${userId}::int, ${today})`,
  )
  return prisma.$queryRaw<DueReminder[]>`
    UPDATE "MealReminder" r SET "lastSentOn" = d."today"::date
    FROM (VALUES ${Prisma.join(days)}) AS d("userId", "today")
    WHERE r."userId" = d."userId"
      AND (r."lastSentOn" IS NULL OR r."lastSentOn" < d."today"::date)
    RETURNING r."userId", d."today", r."timeZone"`
}

/** The households of those of these people in one, with their members. */
export function findHouseholds(userIds: number[]) {
  return prisma.householdMember.findMany({
    where: { userId: { in: userIds } },
    select: {
      userId: true,
      householdId: true,
      household: { select: { members: { select: { userId: true } } } },
    },
  })
}

// The plans someone sees: their own, and their household's
function plansOf({ userId, householdId }: RemindedPerson): PlanScope[] {
  const own: PlanScope = { name: 'me', userId }
  return householdId === undefined
    ? [own]
    : [own, { name: 'household', userId, householdId }]
}

/**
 * The dishes planned for each person's day, on their own plan and their
 * household's, that aren't cooked yet, made with recipes in their library,
 * as the plan shows them, each meal's main dish first, then the rest in the
 * order they were planned.
 */
export function findDishes(people: RemindedPerson[]) {
  return prisma.plannedMeal.findMany({
    where: {
      OR: people.map(person => ({
        ...NOT_COOKED,
        date: toStoredDate(person.today),
        OR: plansOf(person).map(scope => ownedBy(scope)),
        recipe: savedByAny(person.memberIds),
      })),
    },
    orderBy: [{ slot: 'asc' }, ...MAIN_FIRST],
    select: {
      userId: true,
      householdId: true,
      date: true,
      slot: true,
      recipe: { select: { title: true } },
    },
    take: people.length * MAX_DISHES_EACH,
  })
}
