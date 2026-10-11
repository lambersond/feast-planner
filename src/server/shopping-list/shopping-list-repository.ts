import 'server-only'
import { NOT_COOKED } from '../meal-plan/meal-plan-repository'
import prisma from '@/lib/prisma'
import type { ItemUses } from '@/schemas/shopping-list-schema'
import type { Prisma } from '@prisma/client'

const listFields = {
  mealIds: true,
  meals: true,
  firstDay: true,
  lastDay: true,
  items: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      key: true,
      name: true,
      amount: true,
      recipes: true,
      mealIds: true,
      uses: true,
      checked: true,
    },
  },
} satisfies Prisma.ShoppingListSelect

export type ShoppingListRow = Prisma.ShoppingListGetPayload<{
  select: typeof listFields
}>

export type NewShoppingList = {
  mealIds: number[]
  /** How many meals, counting dishes eaten together once. */
  meals: number
  firstDay: Date
  lastDay: Date
  items: {
    key: string
    name: string
    amount: string
    recipes: string[]
    mealIds: number[]
    uses: ItemUses
    checked: boolean
  }[]
}

// Far more than anyone plans ahead, as the meal plan lists
const MAX_MEALS = 500

export function findList(userId: number) {
  return prisma.shoppingList.findUnique({
    where: { userId },
    select: listFields,
  })
}

/**
 * The user's planned meals from a day on, with what their recipes need.
 * Meals they've cooked are done, so they're left out.
 */
export function findMealsWithIngredients(userId: number, from: Date) {
  return prisma.plannedMeal.findMany({
    where: { userId, date: { gte: from }, ...NOT_COOKED },
    orderBy: [{ date: 'asc' }, { slot: 'asc' }, { id: 'asc' }],
    take: MAX_MEALS,
    select: {
      id: true,
      date: true,
      slot: true,
      recipe: {
        select: {
          id: true,
          title: true,
          ingredients: {
            orderBy: { position: 'asc' },
            select: { quantity: true, name: true },
          },
        },
      },
    },
  })
}

/** The ids of the user's planned meals from a day on, but not cooked. */
export async function findPlannedMealIdsFrom(userId: number, from: Date) {
  const meals = await prisma.plannedMeal.findMany({
    where: { userId, date: { gte: from }, ...NOT_COOKED },
    select: { id: true },
    take: MAX_MEALS,
  })
  return meals.map(meal => meal.id)
}

/** Which of these planned meals the user still has, cooked or not. */
export async function findKeptMealIds(userId: number, ids: number[]) {
  const meals = await prisma.plannedMeal.findMany({
    where: { userId, id: { in: ids } },
    select: { id: true },
  })
  return new Set(meals.map(meal => meal.id))
}

/** Saves the user's list in place of the one they had. */
export function saveList(userId: number, list: NewShoppingList) {
  const items = {
    createMany: {
      data: list.items.map((item, position) => ({ ...item, position })),
    },
  }
  const { mealIds, meals, firstDay, lastDay } = list
  return prisma.shoppingList.upsert({
    where: { userId },
    create: { userId, mealIds, meals, firstDay, lastDay, items },
    update: {
      mealIds,
      meals,
      firstDay,
      lastDay,
      items: { deleteMany: {}, ...items },
    },
    select: listFields,
  })
}

/** Checks an item on the user's list off, or back on. False when it isn't there. */
export async function setChecked(userId: number, id: number, checked: boolean) {
  const { count } = await prisma.shoppingListItem.updateMany({
    where: { id, list: { userId } },
    data: { checked },
  })
  return count > 0
}
