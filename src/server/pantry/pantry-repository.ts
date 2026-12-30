import 'server-only'
import { PANTRY_LOCKS } from '../constants'
import { ownedBy, ownerOf } from '../household/plan-scope'
import { MAIN_FIRST, NOT_COOKED } from '../meal-plan/meal-plan-repository'
import { savedByAny } from '../recipe/recipe-access'
import { LINES_READ, RECIPES_READ } from './constants'
import prisma from '@/lib/prisma'
import type { PlanScope } from '../household/types'
import type { Db } from '../types'
import type { NewPantryRows, RecipesToMatch } from './types'
import type { Prisma } from '@prisma/client'

// Changing a pantry takes its lock, in turn, so adds sent at once can't
// both pass the limit on the same count, or each add the same thing
const lockOf = (scope: PlanScope) =>
  scope.name === 'household'
    ? { lock: PANTRY_LOCKS.household, id: scope.householdId }
    : { lock: PANTRY_LOCKS.own, id: scope.userId }

const itemFields = {
  id: true,
  name: true,
  seenOn: true,
  always: true,
  storedOn: true,
  expiresOn: true,
} satisfies Prisma.PantryItemSelect

// Something with no expiry date
const NO_EXPIRY = {
  // eslint-disable-next-line unicorn/no-null -- how Prisma clears a column
  expiresOn: null,
} satisfies Prisma.PantryItemUpdateManyMutationInput

export type PantryRow = Prisma.PantryItemGetPayload<{
  select: typeof itemFields
}>

/**
 * Runs `change` in one transaction, after any other change to the pantry
 * through here, so it reads the pantry as it was left.
 */
export function changePantry<T>(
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

/**
 * Everything in the pantry. Adds stop at the limit, so a pantry has no more
 * than that to read.
 */
export function findItems(scope: PlanScope, db: Db = prisma) {
  return db.pantryItem.findMany({
    where: ownedBy(scope),
    orderBy: { id: 'asc' },
    select: itemFields,
  })
}

/** The things in the pantry with these ids, of those it has. */
export function findItemsById(scope: PlanScope, ids: number[], db: Db) {
  return db.pantryItem.findMany({
    where: { ...ownedBy(scope), id: { in: ids } },
    select: itemFields,
  })
}

/**
 * Adds things to the pantry by name, each with the same `fields`: the days
 * it was seen, stored and expires on, and whether it's always here.
 */
export async function addItems(
  scope: PlanScope,
  names: string[],
  fields: NewPantryRows,
  db: Db,
) {
  await db.pantryItem.createMany({
    data: names.map(name => ({ ...ownerOf(scope), name, ...fields })),
  })
}

/**
 * Marks things in the pantry as seen on the day `seenOn`. One seen on a
 * later day keeps that day, as when Undo puts back, with its old day,
 * something someone added again meanwhile, or a page left open sends a
 * Still have after a later one.
 */
export async function markSeen(
  scope: PlanScope,
  ids: number[],
  seenOn: Date,
  db: Db,
) {
  await db.pantryItem.updateMany({
    where: { ...ownedBy(scope), id: { in: ids }, seenOn: { lt: seenOn } },
    data: { seenOn },
  })
}

/**
 * Starts again, as stored on the day `day` with no expiry date, the things
 * in the pantry with these ids that expired before it. One with no expiry
 * date is left as it is.
 */
export async function restartExpired(
  scope: PlanScope,
  ids: number[],
  day: Date,
  db: Db,
) {
  await db.pantryItem.updateMany({
    where: { ...ownedBy(scope), id: { in: ids }, expiresOn: { lt: day } },
    data: { storedOn: day, ...NO_EXPIRY },
  })
}

/**
 * Sets the days something in the pantry was stored and expires on, or no
 * expiry date without `expiresOn`. False when it isn't there.
 */
export async function setDates(
  scope: PlanScope,
  id: number,
  storedOn: Date,
  expiresOn: Date | undefined,
  db: Db = prisma,
) {
  const { count } = await db.pantryItem.updateMany({
    where: { ...ownedBy(scope), id },
    data: { storedOn, expiresOn: expiresOn ?? NO_EXPIRY.expiresOn },
  })
  return count > 0
}

/**
 * Marks something in the pantry as always here, or not. False when it
 * isn't there.
 */
export async function setAlways(
  scope: PlanScope,
  id: number,
  always: boolean,
  db: Db = prisma,
) {
  const { count } = await db.pantryItem.updateMany({
    where: { ...ownedBy(scope), id },
    data: { always },
  })
  return count > 0
}

/** Takes something out of the pantry. False when it isn't there. */
export async function deleteItem(scope: PlanScope, id: number, db: Db) {
  const { count } = await db.pantryItem.deleteMany({
    where: { ...ownedBy(scope), id },
  })
  return count > 0
}

// More meals than two weeks of three a day, with sides, on both plans
const MAX_MEALS_HAD = 200

const mealHadFields = {
  id: true,
  date: true,
  cookedOn: true,
  recipe: {
    select: {
      title: true,
      ingredients: {
        orderBy: { position: 'asc' },
        select: { quantity: true, name: true },
      },
    },
  },
} satisfies Prisma.PlannedMealSelect

export type MealHadRow = Prisma.PlannedMealGetPayload<{
  select: typeof mealHadFields
}>

// The plans whose meals someone's pantry hears of: the pantry's own, and in
// a household the person's own plan too. Other members' own plans stay
// theirs, so they never flag anything for someone else
const plansReadBy = (scope: PlanScope) =>
  scope.name === 'household'
    ? [ownedBy(scope), ownedBy({ name: 'me', userId: scope.userId })]
    : [ownedBy(scope)]

/**
 * The meals had from the day `since` to `today` on the plans someone's
 * pantry hears of, as findMealsHadBetween finds them: the ones cooked on
 * those days, and the ones planned for them before today that weren't
 * marked cooked. Each comes with its recipe's title and ingredients, in the
 * one query. The latest planned first, so when there are more, the oldest
 * are the ones left out.
 */
export function findMealsHad(
  scope: PlanScope,
  since: Date,
  today: Date,
  db: Db = prisma,
) {
  return db.plannedMeal.findMany({
    where: {
      AND: [
        { OR: plansReadBy(scope) },
        {
          OR: [
            { cookedOn: { gte: since, lte: today } },
            { ...NOT_COOKED, date: { gte: since, lt: today } },
          ],
        },
      ],
    },
    orderBy: [{ date: 'desc' }, { slot: 'desc' }, ...MAIN_FIRST],
    take: MAX_MEALS_HAD,
    select: mealHadFields,
  })
}

/**
 * The recipes in some people's library to count against a pantry, by id,
 * the newest first, as ids only grow, with all their ingredient lines, in
 * two reads, each bounded: the newest recipes, then their lines, the newest
 * recipe's first and each recipe's in order. Past either bound, the oldest
 * are left out, and `partial` says so: past the lines', the oldest recipe
 * read may have had only some of its lines read, so the recipes from it on
 * are left out, and only whole recipes are given.
 */
export async function findRecipesToMatch(
  userIds: number[],
): Promise<RecipesToMatch> {
  // One more than is kept, to tell when some were left out
  const recipes = await prisma.recipe.findMany({
    where: savedByAny(userIds),
    orderBy: { id: 'desc' },
    take: RECIPES_READ + 1,
    select: { id: true },
  })
  const ids = recipes.slice(0, RECIPES_READ).map(({ id }) => id)
  if (ids.length === 0) return { ids, lines: [], partial: false }

  const lines = await prisma.ingredient.findMany({
    where: { recipeId: { in: ids } },
    orderBy: [{ recipeId: 'desc' }, { position: 'asc' }],
    take: LINES_READ + 1,
    select: {
      recipeId: true,
      quantity: true,
      name: true,
      section: true,
      swaps: true,
    },
  })
  const cut = lines.length > LINES_READ ? lines.at(-1)?.recipeId : undefined
  if (cut === undefined) {
    return { ids, lines, partial: recipes.length > RECIPES_READ }
  }
  return {
    ids: ids.filter(id => id > cut),
    lines: lines.filter(({ recipeId }) => recipeId > cut),
    partial: true,
  }
}
