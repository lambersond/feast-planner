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

/** Saves a new recipe, with the photo it shows when it's one of ours. */
export function createRecipe(
  authorId: number,
  data: RecipeData,
  imageId?: number,
) {
  const { columns, ingredients, steps } = toRows(data)

  return prisma.recipe.create({
    data: {
      ...columns,
      author: { connect: { id: authorId } },
      savedBy: { connect: { id: authorId } },
      ingredients: { create: ingredients },
      steps: { create: steps },
      ...(imageId === undefined ? {} : { image: { connect: { id: imageId } } }),
    },
    include: withDetails,
  })
}

/**
 * Replaces a recipe's fields, ingredients and steps in one transaction. The
 * photo it showed comes off it, unless it's still `imageId`.
 */
export function updateRecipe(id: number, data: RecipeData, imageId?: number) {
  const { columns, ingredients, steps } = toRows(data)

  return prisma.recipe.update({
    where: { id },
    data: {
      ...columns,
      ingredients: { deleteMany: {}, create: ingredients },
      steps: { deleteMany: {}, create: steps },
      image:
        imageId === undefined
          ? { disconnect: true }
          : { connect: { id: imageId } },
    },
    include: withDetails,
  })
}

export function deleteRecipe(id: number) {
  return prisma.recipe.delete({ where: { id } })
}
