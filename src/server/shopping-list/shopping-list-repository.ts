import 'server-only'
import { ownedBy, ownerOf, type PlanScope } from '../household/plan-scope'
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

// Changing a list takes a lock, with the id of whose it is, in turn, so adds
// sent at once can't all pass the limit on the same count, or each add the
// same thing, and an add can't start a new shop over a list just made. A
// household's list has a lock of its own, as its id can be a person's too
const CHANGE_LOCK = 5_280_441
const HOUSEHOLD_CHANGE_LOCK = 5_280_442

const lockOf = (scope: PlanScope) =>
  scope.name === 'household'
    ? { lock: HOUSEHOLD_CHANGE_LOCK, id: scope.householdId }
    : { lock: CHANGE_LOCK, id: scope.userId }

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

// A plan has one list at most, so the columns that say whose it is find it
const listOf = (scope: PlanScope) => ownerOf(scope)

/** The plan's list, if it has one. */
export function findList(scope: PlanScope, db: Db = prisma) {
  return db.shoppingList.findUnique({
    where: listOf(scope),
    select: listFields,
  })
}

/**
 * Runs `change` in one transaction, after any other change to the plan's
 * list through here, so it reads the list as it was left.
 */
export function changeList<T>(
  scope: PlanScope,
  change: (db: Db) => Promise<T>,
) {
  const { lock, id } = lockOf(scope)
  return prisma.$transaction(async tx => {
    // $queryRaw can't read the lock function's empty result
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lock}::int, ${id}::int)`
    return change(tx)
  })
}

// The plan's meals to shop for from a day on: not cooked, as those are done,
// and made with recipes the plan's people can see (`seen`, from seenBy). A
// meal whose recipe went out of sight, as when its maker left the household
// or made it private, can stay on the plan, but isn't read through it.
const toShopFor = (
  scope: PlanScope,
  from: Date,
  seen: Prisma.RecipeWhereInput,
) =>
  ({
    ...ownedBy(scope),
    date: { gte: from },
    ...NOT_COOKED,
    recipe: seen,
  }) satisfies Prisma.PlannedMealWhereInput

/**
 * The plan's meals to shop for from a day on, with what their recipes need:
 * the meals not cooked yet whose recipes are among those `seen`.
 */
export function findMealsWithIngredients(
  scope: PlanScope,
  from: Date,
  seen: Prisma.RecipeWhereInput,
) {
  return prisma.plannedMeal.findMany({
    where: toShopFor(scope, from, seen),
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

/**
 * The ids of the plan's meals to shop for from a day on, as
 * findMealsWithIngredients finds them.
 */
export async function findPlannedMealIdsFrom(
  scope: PlanScope,
  from: Date,
  seen: Prisma.RecipeWhereInput,
) {
  const meals = await prisma.plannedMeal.findMany({
    where: toShopFor(scope, from, seen),
    select: { id: true },
    take: MAX_MEALS,
  })
  return meals.map(meal => meal.id)
}

/** Which of these meals are still on the plan, cooked or not. */
export async function findKeptMealIds(scope: PlanScope, ids: number[]) {
  const meals = await prisma.plannedMeal.findMany({
    where: { ...ownedBy(scope), id: { in: ids } },
    select: { id: true },
  })
  return new Set(meals.map(meal => meal.id))
}

/**
 * Saves the plan's list, made from it, in place of the one it had. What was
 * added stays, where it was, checked off or not, unless `newShop` says the
 * last shop is over: then only what wasn't checked off stays. It's kept in
 * this same write, so nothing added meanwhile is lost.
 */
export function saveList(
  scope: PlanScope,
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
    where: listOf(scope),
    create: { ...ownerOf(scope), mealIds, meals, firstDay, lastDay, items },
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

/** What adding things to a list changes on it. */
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
 * Adds things to the plan's list, making one with no meals from `day` when
 * it has none.
 */
export function addItems(
  scope: PlanScope,
  { day, newShop, add, uncheck }: AddedItems,
  db: Db = prisma,
) {
  const shop = newShopFrom(day)
  const items = {
    createMany: { data: add.map(item => ({ ...item, ...ADDED_FIELDS })) },
  }
  return db.shoppingList.upsert({
    where: listOf(scope),
    create: { ...ownerOf(scope), ...shop, items },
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
 * Starts a new shop on the plan's list from `day`, once the last is over:
 * with no meals, and only what was added and hadn't been checked off.
 */
export async function startShop(scope: PlanScope, day: Date, db: Db = prisma) {
  await db.shoppingList.update({
    where: listOf(scope),
    data: { ...newShopFrom(day), items: { deleteMany: ENDED_SHOP } },
    select: { id: true },
  })
}

/** Checks an item on the plan's list off, or back on. False when it isn't there. */
export async function setChecked(
  scope: PlanScope,
  id: number,
  checked: boolean,
  db: Db = prisma,
) {
  const { count } = await db.shoppingListItem.updateMany({
    where: { id, list: ownedBy(scope) },
    data: { checked },
  })
  return count > 0
}

/**
 * Takes something added off the plan's list. False when it isn't there, or
 * came from the plan.
 */
export async function deleteAddedItem(
  scope: PlanScope,
  id: number,
  db: Db = prisma,
) {
  const { count } = await db.shoppingListItem.deleteMany({
    where: { id, custom: true, list: ownedBy(scope) },
  })
  return count > 0
}
