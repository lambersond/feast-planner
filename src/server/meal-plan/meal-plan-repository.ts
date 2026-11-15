import 'server-only'
import { ownedBy, ownerOf } from '../household/plan-scope'
import prisma from '@/lib/prisma'
import type { PlanScope } from '../household/types'
import type { Db } from '../types'
import type { PlannedMealInput } from './types'
import type { MealSlot, Prisma } from '@prisma/client'

const plannedMealFields = {
  id: true,
  date: true,
  slot: true,
  recipeId: true,
  cookedOn: true,
} satisfies Prisma.PlannedMealSelect

/** Planned meals that haven't been cooked, which are still on the plan. */
export const NOT_COOKED = {
  // eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
  cookedOn: null,
} satisfies Prisma.PlannedMealWhereInput

export type PlannedMealRow = Prisma.PlannedMealGetPayload<{
  select: typeof plannedMealFields
}>

// Far more than anyone plans ahead, so a runaway plan can't flood the page
const MAX_LISTED = 500

/** The plan's meals from the day `from` on, or up to the day `to`. */
export function findPlannedMeals(scope: PlanScope, from: Date, to?: Date) {
  return prisma.plannedMeal.findMany({
    where: {
      ...ownedBy(scope),
      date: { gte: from, ...(to && { lte: to }) },
    },
    orderBy: [{ date: 'asc' }, { slot: 'asc' }, { id: 'asc' }],
    select: plannedMealFields,
    take: MAX_LISTED,
  })
}

/**
 * The plan's meals cooked between two days, the latest first, with their
 * recipes' titles.
 */
export function findCookedMeals(scope: PlanScope, since: Date, until: Date) {
  return prisma.plannedMeal.findMany({
    where: { ...ownedBy(scope), cookedOn: { gte: since, lte: until } },
    orderBy: [{ cookedOn: 'desc' }, { slot: 'desc' }, { id: 'asc' }],
    select: { ...plannedMealFields, recipe: { select: { title: true } } },
    take: MAX_LISTED,
  })
}

/** Whether anything on the plan was cooked before a day. */
export async function hasCookedBefore(scope: PlanScope, before: Date) {
  const meal = await prisma.plannedMeal.findFirst({
    where: { ...ownedBy(scope), cookedOn: { lt: before } },
    select: { id: true },
  })
  return meal !== null
}

/** Adds the meals to the plan, skipping any already on it. Returns the ones added. */
export function createPlannedMeals(
  scope: PlanScope,
  meals: PlannedMealInput[],
  db: Db = prisma,
) {
  return db.plannedMeal.createManyAndReturn({
    data: meals.map(meal => ({ ...meal, ...ownerOf(scope) })),
    skipDuplicates: true,
    select: plannedMealFields,
  })
}

/** Deletes the planned meal if it's on the plan. Returns how many it deleted. */
export async function deletePlannedMeal(scope: PlanScope, id: number) {
  const { count } = await prisma.plannedMeal.deleteMany({
    where: { id, ...ownedBy(scope) },
  })
  return count
}

/**
 * Moves a meal on the plan that hasn't been cooked to another meal of a
 * day, as it is otherwise. Undefined when there's no such meal. Throws when
 * the plan has its recipe for that meal already.
 */
export async function moveNotCookedMeal(
  scope: PlanScope,
  id: number,
  to: { date: Date; slot: MealSlot },
  db: Db = prisma,
) {
  const [moved] = await db.plannedMeal.updateManyAndReturn({
    where: { id, ...ownedBy(scope), ...NOT_COOKED },
    data: to,
    select: plannedMealFields,
  })
  return moved
}

/** The recipe and day of each of these meals that's on the plan. */
export function findMealRecipes(
  scope: PlanScope,
  ids: number[],
  db: Db = prisma,
) {
  return db.plannedMeal.findMany({
    where: { id: { in: ids }, ...ownedBy(scope) },
    select: { id: true, recipeId: true, date: true },
  })
}

/**
 * Marks the plan's meals cooked on a day, or not cooked when there's no
 * day. Returns how many of them it found.
 */
export async function setCookedOn(
  scope: PlanScope,
  ids: number[],
  cookedOn?: Date,
  db: Db = prisma,
) {
  const { count } = await db.plannedMeal.updateMany({
    where: { id: { in: ids }, ...ownedBy(scope) },
    data: { cookedOn: cookedOn ?? NOT_COOKED.cookedOn },
  })
  return count
}

// More meals than eight weeks of three a day, with sides
const MAX_HAD = 1000

/**
 * The meals had on the plan from the day `since` to `today`: the ones
 * cooked on those days, and the ones planned for them before today that
 * weren't marked cooked.
 */
export function findMealsHadBetween(
  scope: PlanScope,
  since: Date,
  today: Date,
) {
  return prisma.plannedMeal.findMany({
    where: {
      ...ownedBy(scope),
      OR: [
        { cookedOn: { gte: since, lte: today } },
        { ...NOT_COOKED, date: { gte: since, lt: today } },
      ],
    },
    select: { recipeId: true, date: true, cookedOn: true },
    take: MAX_HAD,
  })
}

// Meals still to come on a plan from a day on: not cooked, which keeps
// what was had in its history
const upcomingOn = (scope: PlanScope, from: Date) => ({
  ...ownedBy(scope),
  ...NOT_COOKED,
  date: { gte: from },
})

/** The recipes of the plan's meals still to come from the day `from` on. */
export async function findUpcomingRecipeIds(
  scope: PlanScope,
  from: Date,
  db: Db = prisma,
) {
  const meals = await db.plannedMeal.findMany({
    where: upcomingOn(scope, from),
    distinct: ['recipeId'],
    select: { recipeId: true },
  })
  return meals.map(meal => meal.recipeId)
}

/**
 * Takes off the plan its meals still to come from the day `from` on that
 * are made with these recipes. Cooked ones stay.
 */
export async function deleteUpcomingMeals(
  scope: PlanScope,
  from: Date,
  recipeIds: number[],
  db: Db = prisma,
) {
  await db.plannedMeal.deleteMany({
    where: { ...upcomingOn(scope, from), recipeId: { in: recipeIds } },
  })
}
