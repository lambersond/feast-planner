import 'server-only'
import prisma from '@/lib/prisma'
import {
  findMembers,
  findMembership,
  readHousehold,
} from '@/server/household/household-repository'
import { firstName } from '@/server/household/member-name'
import type { Db } from '../types'
import type { EditAs, Person } from './types'
import type { Prisma } from '@prisma/client'

/**
 * The people whose recipes someone sees: their household's members, in the
 * order they joined, or just them when they're in none. Read through `db`,
 * so in a transaction that changes the household it's as that left it.
 */
export async function householdOf(
  userId: number,
  db: Db = prisma,
): Promise<Person[]> {
  const membership = await findMembership(userId, db)
  const household =
    membership && (await findMembers(membership.householdId, db))
  // Its name doesn't matter: nobody is told whose their own recipes are
  if (!household) return [{ userId, firstName: '' }]

  return household.members.map(member => ({
    userId: member.userId,
    // As on the household's page: "A member" when they have no name
    firstName: firstName(member.user),
  }))
}

/**
 * The recipes in some people's library, as GET /api/user lists it: those
 * any of them saved, which their makers do as they make them.
 */
export const savedByAny = (userIds: number[]) =>
  ({
    savedBy: { some: { id: { in: userIds } } },
  }) satisfies Prisma.RecipeWhereInput

/** The recipes some people made or saved. */
const madeOrSavedBy = (userIds: number[]) =>
  [
    { authorId: { in: userIds } },
    savedByAny(userIds),
  ] satisfies Prisma.RecipeWhereInput[]

const idsOf = (people: Person[]) => people.map(person => person.userId)

/**
 * The recipes someone can see, as Prisma finds them: public ones, and those
 * they or anyone in their household made or saved. Their household is read
 * through `db`.
 */
export async function seenBy(
  userId: number,
  db: Db = prisma,
): Promise<Prisma.RecipeWhereInput> {
  const people = await householdOf(userId, db)
  return { OR: [{ public: true }, ...madeOrSavedBy(idsOf(people))] }
}

// The ids, out of `recipeIds`, of the recipes `where` finds
async function idsAmong(
  recipeIds: number[],
  where: Prisma.RecipeWhereInput,
  db: Db,
) {
  const recipes = await db.recipe.findMany({
    where: { id: { in: recipeIds }, ...where },
    select: { id: true },
  })
  return new Set(recipes.map(recipe => recipe.id))
}

/**
 * The ids, out of `recipeIds`, of the recipes someone can see: public ones,
 * and those they or anyone in their household made or saved.
 */
export async function visibleRecipeIds(
  userId: number,
  recipeIds: number[],
  db: Db = prisma,
): Promise<Set<number>> {
  if (recipeIds.length === 0) return new Set()
  return idsAmong(recipeIds, await seenBy(userId, db), db)
}

/**
 * The ids, out of `recipeIds`, of the recipes in someone's library: those
 * they or anyone in their household saved, as GET /api/user lists them.
 * Unlike what they can see, it leaves out other people's public recipes,
 * which the app can't show on a plan, as it shows each meal's recipe from
 * the library.
 */
export async function libraryRecipeIds(
  userId: number,
  recipeIds: number[],
  db: Db = prisma,
): Promise<Set<number>> {
  if (recipeIds.length === 0) return new Set()
  const people = await householdOf(userId, db)
  return idsAmong(recipeIds, savedByAny(idsOf(people)), db)
}

/**
 * Whose a recipe is, as someone sees it through their household (`people`,
 * from householdOf): '' when it's their own, as they made or saved it; else
 * the first name of the member who made it, or, when its maker isn't one,
 * of the first member who saved it, in the order they joined. Undefined
 * when none of them made or saved it, as with someone else's public recipe.
 */
export function whoseRecipe(
  userId: number,
  people: Person[],
  authorId: number,
  saverIds: number[],
): string | undefined {
  if (authorId === userId || saverIds.includes(userId)) return ''

  const maker = people.find(person => person.userId === authorId)
  const saver = people.find(person => saverIds.includes(person.userId))
  return (maker ?? saver)?.firstName
}

/**
 * How someone can change a recipe, as they see it through their household
 * (`people`, from householdOf): as its maker, who can do anything with it;
 * as a member of its maker's household, who can edit it and change its
 * photo; or, undefined, not at all, as with a recipe they or a member only
 * saved, whose maker is someone else.
 */
export function editingAs(
  userId: number,
  people: Person[],
  authorId: number,
): EditAs | undefined {
  if (authorId === userId) return 'maker'
  return people.some(person => person.userId === authorId)
    ? 'member'
    : undefined
}

/**
 * Runs `change` to a recipe made by `authorId` in one transaction, as long
 * as the person may edit it: its maker, or anyone in a household with them.
 * A member's change runs in turn with changes to the household's members,
 * so neither of them leaves it between what's checked and what's written.
 * Undefined when they may not, as when one of them left the household while
 * this waited its turn.
 */
export async function asEditor<T>(
  userId: number,
  authorId: number,
  change: (db: Db) => Promise<T>,
): Promise<T | undefined> {
  if (authorId === userId) return prisma.$transaction(tx => change(tx))

  const membership = await findMembership(userId)
  if (!membership) return
  const { householdId } = membership

  return readHousehold(householdId, async db => {
    // Read again in turn, as either of them may have left it meanwhile
    const household = await findMembers(householdId, db)
    const ids = household?.members.map(member => member.userId) ?? []
    return ids.includes(userId) && ids.includes(authorId)
      ? change(db)
      : undefined
  })
}

/**
 * Runs `change` in one transaction, given the people whose recipes someone
 * can edit (`makerIds`): them, and everyone in their household. In one, it
 * runs in turn with changes to its members, as asEditor does, reading them
 * in that turn, so a member who leaves meanwhile has none of theirs changed.
 * Someone who left it meanwhile edits just their own.
 */
export async function asHouseholdEditor<T>(
  userId: number,
  change: (db: Db, makerIds: number[]) => Promise<T>,
): Promise<T> {
  const membership = await findMembership(userId)
  if (!membership) return prisma.$transaction(tx => change(tx, [userId]))
  const { householdId } = membership

  return readHousehold(householdId, async db => {
    const household = await findMembers(householdId, db)
    const ids = household?.members.map(member => member.userId) ?? []
    return change(db, ids.includes(userId) ? ids : [userId])
  })
}
