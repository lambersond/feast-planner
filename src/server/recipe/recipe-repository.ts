import 'server-only'
import { isUniqueViolation } from '../db-errors'
import prisma from '@/lib/prisma'
import type { Db } from '../types'
import type { CopyOf, RecipeToSave } from './types'
import type { Prisma } from '@prisma/client'

const withDetails = {
  ingredients: { orderBy: { position: 'asc' } },
  steps: { orderBy: { position: 'asc' } },
} satisfies Prisma.RecipeInclude

export type RecipeWithDetails = Prisma.RecipeGetPayload<{
  include: typeof withDetails
}>

/** Splits validated recipe data into its columns and its ordered children. */
function toRows({ ingredients, steps, ...columns }: RecipeToSave) {
  return {
    columns,
    ingredients: ingredients.map(
      ({ quantity, name, section, swaps }, position) => ({
        position,
        quantity,
        name,
        section: section || undefined,
        // A line without swaps is left to the column's default, none
        ...(swaps?.length ? { swaps } : {}),
      }),
    ),
    steps: steps.map(({ text, section }, position) => ({
      position,
      text,
      section: section || undefined,
    })),
  }
}

export async function findRecipe(id: number) {
  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: withDetails,
  })
  return recipe ?? undefined
}

/**
 * Recipes by their ids, in one query, each with which of some people saved
 * it.
 */
export function findRecipes(ids: number[], saverIds: number[]) {
  return prisma.recipe.findMany({
    where: { id: { in: ids } },
    include: {
      ...withDetails,
      savedBy: { where: { id: { in: saverIds } }, select: { id: true } },
    },
  })
}

// What recipe lists and cards show of each recipe
const summaryFields = {
  id: true,
  title: true,
  sourceUrl: true,
  sourceName: true,
  imageUrl: true,
  public: true,
  authorId: true,
  tags: true,
  prepTime: true,
  cookTime: true,
  totalTime: true,
  calories: true,
} satisfies Prisma.RecipeSelect

/**
 * The recipes any of some people saved, each once, oldest first, with which
 * of them saved it.
 */
export function findSavedBy(userIds: number[]) {
  const among = { id: { in: userIds } }
  return prisma.recipe.findMany({
    where: { savedBy: { some: among } },
    orderBy: { createdAt: 'asc' },
    select: {
      ...summaryFields,
      savedBy: { where: among, select: { id: true } },
    },
  })
}

export type LibraryRecipe = Awaited<ReturnType<typeof findSavedBy>>[number]

/** Which of some people saved a recipe. */
export async function findSaversOf(recipeId: number, userIds: number[]) {
  const savers = await prisma.user.findMany({
    where: { id: { in: userIds }, recipes: { some: { id: recipeId } } },
    select: { id: true },
  })
  return savers.map(saver => saver.id)
}

export async function findRecipeAccess(id: number) {
  const recipe = await prisma.recipe.findUnique({
    where: { id },
    select: { authorId: true, public: true, imported: true, sharedBy: true },
  })
  return recipe ?? undefined
}

export function countPublicRecipes(authorId: number, exceptId?: number) {
  return prisma.recipe.count({
    where: {
      authorId,
      public: true,
      ...(exceptId === undefined ? {} : { id: { not: exceptId } }),
    },
  })
}

export async function findRecipeBySourceUrl(
  authorId: number,
  sourceUrl: string,
) {
  const recipe = await prisma.recipe.findFirst({
    where: { authorId, sourceUrl },
    select: { id: true, title: true },
  })
  return recipe ?? undefined
}

/**
 * Puts a photo on a recipe, as long as it's not deleted and either still on
 * it, whoever added it, or waiting on no recipe, uploaded by the person
 * saving. That's checked as it's put on, so two saves at once can't both
 * take it, and one the cleanup is deleting stays off. Gives whether it's on.
 */
async function attachPhoto(
  tx: Db,
  uploaderId: number,
  recipeId: number,
  imageId: number,
) {
  const attached = await tx.$executeRaw`
    UPDATE "RecipeImage" SET "recipeId" = ${recipeId}
    WHERE "id" = ${imageId} AND "deletedAt" IS NULL
      AND (("userId" = ${uploaderId} AND "recipeId" IS NULL)
        OR "recipeId" = ${recipeId})`
  return attached > 0
}

/**
 * Puts back the photo a save took off a recipe, whoever added it, when the
 * photo the recipe was saved with can't go on after all. It was on the
 * recipe in this save's transaction, so only a delete could take it since.
 */
async function putBack(tx: Db, recipeId: number, imageId: number) {
  const attached = await tx.$executeRaw`
    UPDATE "RecipeImage" SET "recipeId" = ${recipeId}
    WHERE "id" = ${imageId} AND "deletedAt" IS NULL AND "recipeId" IS NULL`
  return attached > 0
}

/**
 * Takes the photo a recipe shows off it, unless it's `keepId`. In SQL, as
 * Prisma empties a column only when given null, which this project doesn't
 * write.
 */
function detachPhoto(tx: Db, recipeId: number, keepId?: number) {
  return keepId === undefined
    ? tx.$executeRaw`
        UPDATE "RecipeImage" SET "recipeId" = NULL
        WHERE "recipeId" = ${recipeId}`
    : tx.$executeRaw`
        UPDATE "RecipeImage" SET "recipeId" = NULL
        WHERE "recipeId" = ${recipeId} AND "id" <> ${keepId}`
}

/** The photo a recipe shows, read once it's the save's turn. */
async function shownPhoto(tx: Db, recipeId: number) {
  const photo = await tx.recipeImage.findUnique({
    where: { recipeId },
    select: { id: true, url: true },
  })
  return photo ?? undefined
}

/** The recipe as saved, showing no photo when `imageId` can't be put on it. */
async function showingPhoto(
  tx: Db,
  authorId: number,
  recipe: RecipeWithDetails,
  imageId?: number,
) {
  if (
    imageId === undefined ||
    (await attachPhoto(tx, authorId, recipe.id, imageId))
  ) {
    return recipe
  }
  return tx.recipe.update({
    where: { id: recipe.id },
    data: { imageUrl: '' },
    include: withDetails,
  })
}

/**
 * Saves a new recipe, with the photo it shows when it's one of ours. It
 * shows none when that photo can't be put on it. A copy someone adds from a
 * share link (`copyOf`) is marked with who shared it, and the link.
 */
export function createRecipe(
  authorId: number,
  data: RecipeToSave,
  imageId?: number,
  copyOf?: CopyOf,
) {
  const { columns, ingredients, steps } = toRows(data)

  return prisma.$transaction(async tx => {
    const recipe = await tx.recipe.create({
      data: {
        ...columns,
        ...(copyOf && {
          sharedBy: copyOf.sharedBy,
          sharedFrom: { connect: { id: copyOf.shareId } },
        }),
        author: { connect: { id: authorId } },
        savedBy: { connect: { id: authorId } },
        ingredients: { create: ingredients },
        steps: { create: steps },
      },
      include: withDetails,
    })
    return showingPhoto(tx, authorId, recipe, imageId)
  })
}

/**
 * Saves a copy someone adds from a share link, as createRecipe does.
 * Undefined, saving nothing, when they already have a copy from that link,
 * as when they added it twice at once: each has one.
 */
export async function createCopy(
  authorId: number,
  data: RecipeToSave,
  imageId: number | undefined,
  copyOf: CopyOf,
) {
  try {
    return await createRecipe(authorId, data, imageId, copyOf)
  } catch (error) {
    if (isUniqueViolation(error)) return
    throw error
  }
}

/** The copy someone added from a share link, if they have. */
export async function findCopyFrom(authorId: number, shareId: number) {
  const copy = await prisma.recipe.findFirst({
    where: { sharedFromId: shareId, authorId },
    select: { id: true },
  })
  return copy ?? undefined
}

/** A recipe as saved, and the photo the save took off it, to delete. */
type SavedRecipe = {
  recipe: RecipeWithDetails
  replaced?: { id: number; url: string }
}

/**
 * Replaces a recipe's fields, ingredients and steps, through `db`, the
 * transaction its editor's change runs in. The photo it showed comes off
 * it, unless it's still `imageId`. When `imageId` can't be put on it, as
 * another save or the cleanup took it meanwhile, the photo it showed stays.
 */
export async function updateRecipe(
  db: Db,
  editorId: number,
  id: number,
  data: RecipeToSave,
  imageId?: number,
): Promise<SavedRecipe> {
  const { columns, ingredients, steps } = toRows(data)

  // Saved first, so saves of one recipe at once take turns from here
  const recipe = await db.recipe.update({
    where: { id },
    data: {
      ...columns,
      ingredients: { deleteMany: {}, create: ingredients },
      steps: { deleteMany: {}, create: steps },
    },
    include: withDetails,
  })
  const shown = await shownPhoto(db, id)
  await detachPhoto(db, id, imageId)
  if (imageId === undefined || (await attachPhoto(db, editorId, id, imageId))) {
    return { recipe, replaced: shown?.id === imageId ? undefined : shown }
  }
  if (shown && (await putBack(db, id, shown.id))) {
    return {
      recipe: await db.recipe.update({
        where: { id },
        data: { imageUrl: shown.url },
        include: withDetails,
      }),
    }
  }
  return {
    recipe: await db.recipe.update({
      where: { id },
      data: { imageUrl: '' },
      include: withDetails,
    }),
    replaced: shown,
  }
}

/**
 * Thrown out of a photo's change when the photo can't go on after all, so
 * its transaction undoes it.
 */
export class PhotoTaken extends Error {}

/**
 * Puts a photo on a recipe in place of the one it shows, changing nothing
 * else, through `db`, the transaction its editor's change runs in. Gives the
 * recipe and the photo it took off, to delete. When the photo can't be put
 * on it, as another save or the cleanup took it meanwhile, it throws
 * PhotoTaken, so the recipe stays as it was.
 */
export async function replacePhoto(
  db: Db,
  editorId: number,
  id: number,
  imageUrl: string,
  imageId: number,
): Promise<SavedRecipe> {
  // Changed first, so saves of one recipe at once take turns from here
  const recipe = await db.recipe.update({
    where: { id },
    data: { imageUrl },
    include: withDetails,
  })
  const shown = await shownPhoto(db, id)
  await detachPhoto(db, id, imageId)
  if (!(await attachPhoto(db, editorId, id, imageId))) throw new PhotoTaken()
  return { recipe, replaced: shown?.id === imageId ? undefined : shown }
}

export function deleteRecipe(id: number) {
  return prisma.recipe.delete({ where: { id }, select: { id: true } })
}
