import 'server-only'
import prisma from '@/lib/prisma'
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

export type PlannedMealInput = { recipeId: number; date: Date; slot: MealSlot }

// Far more than anyone plans ahead, so a runaway plan can't flood the page
const MAX_LISTED = 500

/** The user's meals from the day `from` on, or up to the day `to`. */
export function findPlannedMeals(userId: number, from: Date, to?: Date) {
  return prisma.plannedMeal.findMany({
    where: { userId, date: { gte: from, ...(to && { lte: to }) } },
    orderBy: [{ date: 'asc' }, { slot: 'asc' }, { id: 'asc' }],
    select: plannedMealFields,
    take: MAX_LISTED,
  })
}

/** The meals the user cooked between two days, the latest first. */
export function findCookedMeals(userId: number, since: Date, until: Date) {
  return prisma.plannedMeal.findMany({
    where: { userId, cookedOn: { gte: since, lte: until } },
    orderBy: [{ cookedOn: 'desc' }, { slot: 'desc' }, { id: 'asc' }],
    select: plannedMealFields,
    take: MAX_LISTED,
  })
}

/** Whether the user cooked anything before a day. */
export async function hasCookedBefore(userId: number, before: Date) {
  const meal = await prisma.plannedMeal.findFirst({
    where: { userId, cookedOn: { lt: before } },
    select: { id: true },
  })
  return meal !== null
}

/** The ids, out of `ids`, of recipes the user has saved. */
export async function findSavedRecipeIds(userId: number, ids: number[]) {
  const recipes = await prisma.recipe.findMany({
    where: { id: { in: ids }, savedBy: { some: { id: userId } } },
    select: { id: true },
  })
  return new Set(recipes.map(recipe => recipe.id))
}

/** Adds the meals, skipping any already planned. Returns the ones added. */
export function createPlannedMeals(userId: number, meals: PlannedMealInput[]) {
  return prisma.plannedMeal.createManyAndReturn({
    data: meals.map(meal => ({ ...meal, userId })),
    skipDuplicates: true,
    select: plannedMealFields,
  })
}

/** Deletes the planned meal if it's the user's. Returns how many it deleted. */
export async function deletePlannedMeal(userId: number, id: number) {
  const { count } = await prisma.plannedMeal.deleteMany({
    where: { id, userId },
  })
  return count
}

/**
 * Marks the user's planned meals cooked on a day, or not cooked when there's
 * no day. Returns how many of them it found.
 */
export async function setCookedOn(
  userId: number,
  ids: number[],
  cookedOn?: Date,
) {
  const { count } = await prisma.plannedMeal.updateMany({
    where: { id: { in: ids }, userId },
    data: { cookedOn: cookedOn ?? NOT_COOKED.cookedOn },
  })
  return count
}

// More meals than eight weeks of three a day, with sides
const MAX_HAD = 1000

/**
 * The meals the user had from the day `since` to `today`: the ones cooked
 * on those days, and the ones planned for them before today that weren't
 * marked cooked.
 */
export function findMealsHadBetween(userId: number, since: Date, today: Date) {
  return prisma.plannedMeal.findMany({
    where: {
      userId,
      OR: [
        { cookedOn: { gte: since, lte: today } },
        { ...NOT_COOKED, date: { gte: since, lt: today } },
      ],
    },
    select: { recipeId: true, date: true, cookedOn: true },
    take: MAX_HAD,
  })
}
