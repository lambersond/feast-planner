import 'server-only'
import { after } from 'next/server'
import { householdOf, whoseRecipe } from './recipe-access'
import * as repository from './recipe-repository'
import { MAX_PUBLIC_RECIPES } from '@/constants'
import { recipeImageService } from '@/server/recipe-image'
import type {
  RecipeData,
  RecipeDetail,
  RecipeSummary,
} from '@/schemas/recipe-schema'

export type RecipeFailure = {
  error: 'NOT_FOUND' | 'PUBLIC_LIMIT_REACHED' | 'PHOTO_REFUSED'
  message: string
}

const NOT_FOUND: RecipeFailure = {
  error: 'NOT_FOUND',
  message: "That recipe doesn't exist or isn't yours.",
}

const PUBLIC_LIMIT_REACHED: RecipeFailure = {
  error: 'PUBLIC_LIMIT_REACHED',
  message: `You can have up to ${MAX_PUBLIC_RECIPES} public recipes. Make one of them private first.`,
}

// Adding it afresh gives a new photo of the person's own to put on
const PHOTO_REFUSED: RecipeFailure = {
  error: 'PHOTO_REFUSED',
  message: 'That photo can’t be added to this recipe. Try adding it again.',
}

// Whose a recipe is goes with it only when it's another member's
const byWhom = (addedBy?: string) => (addedBy ? { addedBy } : {})

function toDetail(
  recipe: repository.RecipeWithDetails,
  addedBy?: string,
): RecipeDetail {
  return {
    id: recipe.id,
    authorId: recipe.authorId,
    ...byWhom(addedBy),
    title: recipe.title,
    description: recipe.description ?? '',
    sourceUrl: recipe.sourceUrl ?? '',
    sourceName: recipe.sourceName ?? '',
    imageUrl: recipe.imageUrl ?? '',
    prepTime: recipe.prepTime ?? 0,
    cookTime: recipe.cookTime ?? 0,
    totalTime: recipe.totalTime ?? 0,
    servings: recipe.servings ?? 0,
    calories: recipe.calories ?? 0,
    tags: recipe.tags,
    public: recipe.public ?? false,
    ingredients: recipe.ingredients.map(({ quantity, name, section }) => ({
      quantity,
      name,
      ...(section ? { section } : {}),
    })),
    steps: recipe.steps.map(({ text, section }) => ({
      text,
      ...(section ? { section } : {}),
    })),
  }
}

function toSummary(
  recipe: repository.LibraryRecipe,
  addedBy?: string,
): RecipeSummary {
  return {
    id: recipe.id,
    authorId: recipe.authorId,
    ...byWhom(addedBy),
    title: recipe.title,
    sourceUrl: recipe.sourceUrl ?? '',
    sourceName: recipe.sourceName ?? '',
    imageUrl: recipe.imageUrl ?? '',
    public: recipe.public ?? false,
    tags: recipe.tags,
    prepTime: recipe.prepTime ?? 0,
    cookTime: recipe.cookTime ?? 0,
    totalTime: recipe.totalTime ?? 0,
    calories: recipe.calories ?? 0,
  }
}

/**
 * Anyone can read a public recipe. Other recipes are for whoever made or
 * saved them, and their household, who are told whose it is.
 */
export async function getRecipe(id: number, viewerId?: number) {
  const recipe = await repository.findRecipe(id)
  if (!recipe) return
  // Signed out, there's no household to see it through
  if (viewerId === undefined) {
    return recipe.public ? toDetail(recipe) : undefined
  }
  if (recipe.authorId === viewerId) return toDetail(recipe)

  const people = await householdOf(viewerId)
  const savers = await repository.findSaversOf(
    id,
    people.map(person => person.userId),
  )
  const addedBy = whoseRecipe(viewerId, people, recipe.authorId, savers)
  if (addedBy === undefined && !recipe.public) return
  return toDetail(recipe, addedBy)
}

/**
 * The recipes someone has to plan with: every one they or anyone in their
 * household saved, each once, oldest first, saying whose it is when it's
 * another member's.
 */
export async function getLibrary(userId: number): Promise<RecipeSummary[]> {
  const people = await householdOf(userId)
  const recipes = await repository.findSavedBy(
    people.map(person => person.userId),
  )
  return recipes.map(recipe =>
    toSummary(
      recipe,
      whoseRecipe(
        userId,
        people,
        recipe.authorId,
        recipe.savedBy.map(saver => saver.id),
      ),
    ),
  )
}

export async function findSavedFromSource(userId: number, sourceUrl: string) {
  return sourceUrl
    ? repository.findRecipeBySourceUrl(userId, sourceUrl)
    : undefined
}

export async function createRecipe(
  userId: number,
  data: RecipeData,
): Promise<RecipeDetail | RecipeFailure> {
  if (
    data.public &&
    (await repository.countPublicRecipes(userId)) >= MAX_PUBLIC_RECIPES
  ) {
    return PUBLIC_LIMIT_REACHED
  }

  const { imageUrl, imageId } = await recipeImageService.pictureFor(
    userId,
    data.imageUrl,
  )
  return toDetail(
    await repository.createRecipe(userId, { ...data, imageUrl }, imageId),
  )
}

export async function updateRecipe(
  userId: number,
  id: number,
  data: RecipeData,
): Promise<RecipeDetail | RecipeFailure> {
  const existing = await repository.findRecipeAccess(id)
  if (!existing || existing.authorId !== userId) return NOT_FOUND

  // Only making a recipe public counts against the limit, so a recipe that is
  // already public can still be edited
  if (
    data.public &&
    !existing.public &&
    (await repository.countPublicRecipes(userId, id)) >= MAX_PUBLIC_RECIPES
  ) {
    return PUBLIC_LIMIT_REACHED
  }

  // Read before the save takes it off, to delete once the save is done
  const previous = await recipeImageService.photoOn(id)
  const picture = await recipeImageService.pictureFor(userId, data.imageUrl, id)
  // A photo that can't be used any more, from a form opened before the photo
  // was changed, leaves the recipe's photo as it is. Only Remove, or a link
  // to another site, takes it off
  const { imageUrl, imageId } =
    data.imageUrl && !picture.imageUrl && previous
      ? { imageUrl: previous.url, imageId: previous.id }
      : picture
  const { recipe, replaced } = await repository.updateRecipe(
    userId,
    id,
    { ...data, imageUrl },
    imageId,
  )

  // A photo replaced or removed is deleted only once the save has taken it
  // off the recipe, so a save that fails leaves the recipe as it was. The
  // answer doesn't wait for it: Blob can take minutes to give up
  if (replaced) after(() => recipeImageService.deletePhotos([replaced]))
  return toDetail(recipe)
}

/**
 * Puts a photo just added on the author's recipe, changing nothing else, as
 * from the recipe's page. It goes on by a full save's rules: the person's own
 * photo, not deleted, and on no other recipe. A photo it replaces is deleted
 * once it's off. A photo that can't go on changes nothing.
 */
export async function setRecipePhoto(
  userId: number,
  id: number,
  url: string,
): Promise<RecipeDetail | RecipeFailure> {
  const existing = await repository.findRecipeAccess(id)
  if (!existing || existing.authorId !== userId) return NOT_FOUND

  // Only a photo kept in Feast Planner. A link to another site's photo is
  // for the edit form
  const { imageId } = await recipeImageService.pictureFor(userId, url, id)
  if (imageId === undefined) return PHOTO_REFUSED

  const saved = await repository.replacePhoto(userId, id, url, imageId)
  if (!saved) return PHOTO_REFUSED

  // As with a full save, the answer doesn't wait for Blob
  const { recipe, replaced } = saved
  if (replaced) after(() => recipeImageService.deletePhotos([replaced]))
  return toDetail(recipe)
}

export async function deleteRecipe(userId: number, id: number) {
  const existing = await repository.findRecipeAccess(id)
  if (!existing || existing.authorId !== userId) return false

  // Deleting the recipe takes its photo off it, and then the photo goes too
  const photo = await recipeImageService.photoOn(id)
  await repository.deleteRecipe(id)
  if (photo) after(() => recipeImageService.deletePhotos([photo]))
  return true
}
