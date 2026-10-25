import 'server-only'
import prisma from '@/lib/prisma'
import {
  findMembers,
  findMembership,
} from '@/server/household/household-repository'
import type { Prisma } from '@prisma/client'

/** Where recipes are read: the database, or a transaction in it. */
type Db = Prisma.TransactionClient | typeof prisma

/** Someone whose recipes the person sees, by the name they go by. */
export type Person = { userId: number; firstName: string }

// What someone without a name is called, as on the household's page
const NO_NAME = 'A member'

/** The first word of someone's name, or "A member" when they have none. */
const firstName = (name: string | null) =>
  name?.trim().split(/\s+/, 1)[0] || NO_NAME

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
    firstName: firstName(member.user.name),
  }))
}

// The recipes in some people's library, as GET /api/user lists it: those
// any of them saved, which their makers do as they make them
const savedByAny = (userIds: number[]) =>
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
