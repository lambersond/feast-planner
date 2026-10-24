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
    // What the user added keeps its position when the list is made again
    // from the plan, so it can share one with something the plan needs
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      key: true,
      name: true,
      amount: true,
      recipes: true,
      mealIds: true,
      uses: true,
      checked: true,
      position: true,
      custom: true,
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

/** Things the user adds, by name, at the positions they go in. */
export type NewAddedItem = { key: string; name: string; position: number }

/** Where the list is read and written: the database, or a transaction in it. */
export type Db = Prisma.TransactionClient

// Far more than anyone plans ahead, as the meal plan lists
const MAX_MEALS = 500

// Changing someone's list takes this lock, with their id, in turn, so adds
// sent at once can't all pass the limit on the same count, or each add the
// same thing, and an add can't start a new shop over a list just made
const CHANGE_LOCK = 5_280_441

// What the user added and checked off goes once the shop is over, with what
// came from the plan, since only what they still need carries on
const ENDED_SHOP = { OR: [{ custom: false }, { checked: true }] }

// A new shop starts from a day with no meals
const newShopFrom = (day: Date) => ({
  mealIds: [],
  meals: 0,
  firstDay: day,
  lastDay: day,
})

// Things added have no amount, recipes or uses, as nothing planned needs them
const ADDED_FIELDS = {
  amount: '',
  recipes: [],
  mealIds: [],
  uses: { meals: [], dishes: [] },
  custom: true,
}

export function findList(userId: number, db: Db = prisma) {
  return db.shoppingList.findUnique({
    where: { userId },
    select: listFields,
  })
}

/**
 * Runs `change` in one transaction, after any other change to the user's
 * list through here, so it reads the list as they left it.
 */
export function changeList<T>(userId: number, change: (db: Db) => Promise<T>) {
  return prisma.$transaction(async tx => {
    // $queryRaw can't read the lock function's empty result
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CHANGE_LOCK}::int, ${userId}::int)`
    return change(tx)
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

/**
 * Saves the user's list from the plan in place of the one they had. What
 * they added stays, where it was, checked off or not, unless `newShop` says
 * the last shop is over: then only what they hadn't checked off stays. It's
 * kept in this same write, so nothing they add meanwhile is lost.
 */
export function saveList(
  userId: number,
  list: NewShoppingList,
  newShop: boolean,
  db: Db = prisma,
) {
  const items = {
    createMany: {
      data: list.items.map((item, position) => ({ ...item, position })),
    },
  }
  const { mealIds, meals, firstDay, lastDay } = list
  return db.shoppingList.upsert({
    where: { userId },
    create: { userId, mealIds, meals, firstDay, lastDay, items },
    update: {
      mealIds,
      meals,
      firstDay,
      lastDay,
      items: { deleteMany: newShop ? ENDED_SHOP : { custom: false }, ...items },
    },
    select: listFields,
  })
}

/** What adding things to the user's list changes on it. */
export type AddedItems = {
  /** The day the list starts on, when it's new or `newShop`. */
  day: Date
  /**
   * Whether the last shop is over, so a new one starts from `day`, with no
   * meals and only what they added and hadn't checked off.
   */
  newShop: boolean
  add: NewAddedItem[]
  /** Things already added, but checked off, that they need again. */
  uncheck: number[]
}

/**
 * Adds things to the user's list, making one with no meals from `day` when
 * they have none.
 */
export function addItems(
  userId: number,
  { day, newShop, add, uncheck }: AddedItems,
  db: Db = prisma,
) {
  const shop = newShopFrom(day)
  const items = {
    createMany: { data: add.map(item => ({ ...item, ...ADDED_FIELDS })) },
  }
  return db.shoppingList.upsert({
    where: { userId },
    create: { userId, ...shop, items },
    update: {
      ...(newShop && shop),
      items: {
        ...(newShop && { deleteMany: ENDED_SHOP }),
        ...(uncheck.length > 0 && {
          updateMany: {
            where: { id: { in: uncheck } },
            data: { checked: false },
          },
        }),
        ...items,
      },
    },
    select: listFields,
  })
}

/**
 * Starts a new shop on the user's list from `day`, once the last is over:
 * with no meals, and only what they added and hadn't checked off.
 */
export async function startShop(userId: number, day: Date, db: Db = prisma) {
  await db.shoppingList.update({
    where: { userId },
    data: { ...newShopFrom(day), items: { deleteMany: ENDED_SHOP } },
    select: { id: true },
  })
}

/** Checks an item on the user's list off, or back on. False when it isn't there. */
export async function setChecked(
  userId: number,
  id: number,
  checked: boolean,
  db: Db = prisma,
) {
  const { count } = await db.shoppingListItem.updateMany({
    where: { id, list: { userId } },
    data: { checked },
  })
  return count > 0
}

/**
 * Takes something the user added off their list. False when it isn't there,
 * or came from the plan.
 */
export async function deleteAddedItem(
  userId: number,
  id: number,
  db: Db = prisma,
) {
  const { count } = await db.shoppingListItem.deleteMany({
    where: { id, custom: true, list: { userId } },
  })
  return count > 0
}
