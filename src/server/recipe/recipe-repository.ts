import 'server-only'
import prisma from '@/lib/prisma'
import type { RecipeData } from '@/schemas/recipe-schema'
import type { Prisma } from '@prisma/client'

const withDetails = {
  ingredients: { orderBy: { position: 'asc' } },
  steps: { orderBy: { position: 'asc' } },
} satisfies Prisma.RecipeInclude

export type RecipeWithDetails = Prisma.RecipeGetPayload<{
  include: typeof withDetails
}>

/** Splits validated recipe data into its columns and its ordered children. */
function toRows({ ingredients, steps, ...columns }: RecipeData) {
  return {
    columns,
    ingredients: ingredients.map(({ quantity, name, section }, position) => ({
      position,
      quantity,
      name,
      section: section || undefined,
    })),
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
    select: { authorId: true, public: true },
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
 * Puts a photo on a recipe, as long as it's still the author's, not deleted,
 * and on no other recipe. That's checked as it's put on, so two saves at
 * once can't both take it, and one the cleanup is deleting stays off. Gives
 * whether it's on.
 */
async function attachPhoto(
  tx: Prisma.TransactionClient,
  authorId: number,
  recipeId: number,
  imageId: number,
) {
  const attached = await tx.$executeRaw`
    UPDATE "RecipeImage" SET "recipeId" = ${recipeId}
    WHERE "id" = ${imageId} AND "userId" = ${authorId} AND "deletedAt" IS NULL
      AND ("recipeId" IS NULL OR "recipeId" = ${recipeId})`
  return attached > 0
}

/**
 * Takes the photo a recipe shows off it, unless it's `keepId`. In SQL, as
 * Prisma empties a column only when given null, which this project doesn't
 * write.
 */
function detachPhoto(
  tx: Prisma.TransactionClient,
  recipeId: number,
  keepId?: number,
) {
  return keepId === undefined
    ? tx.$executeRaw`
        UPDATE "RecipeImage" SET "recipeId" = NULL
        WHERE "recipeId" = ${recipeId}`
    : tx.$executeRaw`
        UPDATE "RecipeImage" SET "recipeId" = NULL
        WHERE "recipeId" = ${recipeId} AND "id" <> ${keepId}`
}

/** The photo a recipe shows, read once it's the save's turn. */
async function shownPhoto(tx: Prisma.TransactionClient, recipeId: number) {
  const photo = await tx.recipeImage.findUnique({
    where: { recipeId },
    select: { id: true, url: true },
  })
  return photo ?? undefined
}

/** The recipe as saved, showing no photo when `imageId` can't be put on it. */
async function showingPhoto(
  tx: Prisma.TransactionClient,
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
 * shows none when that photo can't be put on it.
 */
export function createRecipe(
  authorId: number,
  data: RecipeData,
  imageId?: number,
) {
  const { columns, ingredients, steps } = toRows(data)

  return prisma.$transaction(async tx => {
    const recipe = await tx.recipe.create({
      data: {
        ...columns,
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

/** A recipe as saved, and the photo the save took off it, to delete. */
type SavedRecipe = {
  recipe: RecipeWithDetails
  replaced?: { id: number; url: string }
}

/**
 * Replaces a recipe's fields, ingredients and steps in one transaction. The
 * photo it showed comes off it, unless it's still `imageId`. When `imageId`
 * can't be put on it, as another save or the cleanup took it meanwhile, the
 * photo it showed stays.
 */
export function updateRecipe(
  authorId: number,
  id: number,
  data: RecipeData,
  imageId?: number,
): Promise<SavedRecipe> {
  const { columns, ingredients, steps } = toRows(data)

  return prisma.$transaction(async tx => {
    // Saved first, so saves of one recipe at once take turns from here
    const recipe = await tx.recipe.update({
      where: { id },
      data: {
        ...columns,
        ingredients: { deleteMany: {}, create: ingredients },
        steps: { deleteMany: {}, create: steps },
      },
      include: withDetails,
    })
    const shown = await shownPhoto(tx, id)
    await detachPhoto(tx, id, imageId)
    if (
      imageId === undefined ||
      (await attachPhoto(tx, authorId, id, imageId))
    ) {
      return { recipe, replaced: shown?.id === imageId ? undefined : shown }
    }
    if (shown && (await attachPhoto(tx, authorId, id, shown.id))) {
      return {
        recipe: await tx.recipe.update({
          where: { id },
          data: { imageUrl: shown.url },
          include: withDetails,
        }),
      }
    }
    return {
      recipe: await tx.recipe.update({
        where: { id },
        data: { imageUrl: '' },
        include: withDetails,
      }),
      replaced: shown,
    }
  })
}

// Thrown to undo a photo's change when the photo can't go on after all
class PhotoTaken extends Error {}

/**
 * Puts a photo on a recipe in place of the one it shows, changing nothing
 * else, in one transaction. Gives the recipe and the photo it took off, to
 * delete. When the photo can't be put on it, as another save or the cleanup
 * took it meanwhile, it gives nothing and the recipe stays as it was.
 */
export async function replacePhoto(
  authorId: number,
  id: number,
  imageUrl: string,
  imageId: number,
): Promise<SavedRecipe | undefined> {
  try {
    return await prisma.$transaction(async tx => {
      // Changed first, so saves of one recipe at once take turns from here
      const recipe = await tx.recipe.update({
        where: { id },
        data: { imageUrl },
        include: withDetails,
      })
      const shown = await shownPhoto(tx, id)
      await detachPhoto(tx, id, imageId)
      if (!(await attachPhoto(tx, authorId, id, imageId))) {
        throw new PhotoTaken()
      }
      return { recipe, replaced: shown?.id === imageId ? undefined : shown }
    })
  } catch (error) {
    if (error instanceof PhotoTaken) return
    throw error
  }
}

export function deleteRecipe(id: number) {
  return prisma.recipe.delete({ where: { id }, select: { id: true } })
}
