import 'server-only'
import prisma from '@/lib/prisma'
import type { MealSlot, Prisma } from '@prisma/client'

const plannedMealFields = {
  id: true,
  date: true,
  slot: true,
  recipeId: true,
} satisfies Prisma.PlannedMealSelect

export type PlannedMealRow = Prisma.PlannedMealGetPayload<{
  select: typeof plannedMealFields
}>

export type PlannedMealInput = { recipeId: number; date: Date; slot: MealSlot }

// Far more than anyone plans ahead, so a runaway plan can't flood the page
const MAX_LISTED = 500

export function findPlannedMeals(userId: number, from: Date) {
  return prisma.plannedMeal.findMany({
    where: { userId, date: { gte: from } },
    orderBy: [{ date: 'asc' }, { slot: 'asc' }, { id: 'asc' }],
    select: plannedMealFields,
    take: MAX_LISTED,
  })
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

/** Each recipe the user had between two days, with when last and how often. */
export function groupMealsBetween(userId: number, since: Date, before: Date) {
  return prisma.plannedMeal.groupBy({
    by: ['recipeId'],
    where: { userId, date: { gte: since, lt: before } },
    _max: { date: true },
    _count: { _all: true },
  })
}
