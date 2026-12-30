import 'server-only'
import { after } from 'next/server'
import { breaksCheck } from '../db-errors'
import { asEditor, editingAs, householdOf, whoseRecipe } from './recipe-access'
import * as repository from './recipe-repository'
import { MAX_PUBLIC_RECIPES } from '@/constants'
import { recipeImageService } from '@/server/recipe-image'
import { isSiteLink, privateReason } from '@/utils/stays-private'
import type { Person, RecipeFailure, RecipeToSave, Seen } from './types'
import type { RecipeData } from '@/schemas/recipe-schema'
import type { RecipeDetail, RecipeSummary } from '@/schemas/types'
import type { PrivateReason } from '@/utils/types'

const NOT_FOUND: RecipeFailure = {
  error: 'NOT_FOUND',
  message: 'That recipe doesn’t exist or isn’t yours.',
}

// For a recipe the person can see, but not change that way
const NOT_ALLOWED_TO_EDIT: RecipeFailure = {
  error: 'NOT_ALLOWED',
  message:
    'Only whoever made this recipe, or someone in their household, can change it.',
}

const NOT_ALLOWED_TO_DELETE: RecipeFailure = {
  error: 'NOT_ALLOWED',
  message: 'Only whoever made this recipe can delete it.',
}

const PUBLIC_LIMIT_REACHED: RecipeFailure = {
  error: 'PUBLIC_LIMIT_REACHED',
  message: `You can have up to ${MAX_PUBLIC_RECIPES} public recipes. Make one of them private first.`,
}

const STAYS_PRIVATE: Record<PrivateReason, RecipeFailure> = {
  imported: {
    error: 'STAYS_PRIVATE',
    message: 'Recipes imported from a site can’t be made public.',
  },
  shared: {
    error: 'STAYS_PRIVATE',
    message: 'Copies shared with you can’t be made public.',
  },
}

// Adding it afresh gives a new photo of the person's own to put on
const PHOTO_REFUSED: RecipeFailure = {
  error: 'PHOTO_REFUSED',
  message: 'That photo can’t be added to this recipe. Try adding it again.',
}

// How the person who made a recipe sees it: as their own, as whoseRecipe
// says, which they can do anything with
const OWN: Seen = { addedBy: '', editAs: 'maker' }

// Whose a recipe is goes with it only when it's another member's, and how
// the person can change it only when they can
const asSeen = ({ addedBy, editAs }: Seen) => ({
  ...(addedBy ? { addedBy } : {}),
  ...(editAs ? { editAs } : {}),
})

function toDetail(
  recipe: repository.RecipeWithDetails,
  seen: Seen = {},
): RecipeDetail {
  return {
    id: recipe.id,
    authorId: recipe.authorId,
    ...asSeen(seen),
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
    imported: recipe.imported,
    // Only a copy someone shared says who
    ...(recipe.sharedBy ? { sharedBy: recipe.sharedBy } : {}),
    ingredients: recipe.ingredients.map(
      ({ quantity, name, section, swaps }) => ({
        quantity,
        name,
        ...(section ? { section } : {}),
        // Given only when the line offers some, as a section is
        ...(swaps?.length ? { swaps } : {}),
      }),
    ),
    steps: recipe.steps.map(({ text, section }) => ({
      text,
      ...(section ? { section } : {}),
    })),
  }
}

function toSummary(
  recipe: repository.LibraryRecipe,
  seen: Seen,
): RecipeSummary {
  return {
    id: recipe.id,
    authorId: recipe.authorId,
    ...asSeen(seen),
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
 * How someone sees a recipe made by `authorId` through their household
 * (`people`, from householdOf), which of them saved it being `saverIds`:
 * whose it is, and how they can change it.
 */
function seenAmong(
  userId: number,
  people: Person[],
  authorId: number,
  saverIds: number[],
): Seen {
  if (authorId === userId) return OWN
  return {
    addedBy: whoseRecipe(userId, people, authorId, saverIds),
    editAs: editingAs(userId, people, authorId),
  }
}

/**
 * How someone signed in sees a recipe through their household: whose it
 * is, and how they can change it. Their own needs no looking up.
 */
async function seenBy(
  userId: number,
  recipe: { id: number; authorId: number },
): Promise<Seen> {
  if (recipe.authorId === userId) return OWN

  const people = await householdOf(userId)
  const savers = await repository.findSaversOf(
    recipe.id,
    people.map(person => person.userId),
  )
  return seenAmong(userId, people, recipe.authorId, savers)
}

// Whether someone can open a recipe, as they see it: a public one, or one
// they or someone in their household made or saved
const canOpen = (seen: Seen, recipe: { public: boolean | null }) =>
  seen.addedBy !== undefined || Boolean(recipe.public)

/**
 * Why someone can't change a recipe as they asked: it's not found when they
 * can't see it, so nobody learns a private recipe is there, or else they
 * aren't allowed to.
 */
function refusal(
  seen: Seen,
  recipe: { public: boolean | null },
  notAllowed: RecipeFailure,
) {
  return seen.addedBy !== undefined || recipe.public ? notAllowed : NOT_FOUND
}

/**
 * Why someone can no longer change a recipe, once their change has waited
 * its turn while they, or its maker, left the household.
 */
async function leftMeanwhile(
  userId: number,
  id: number,
  existing: { authorId: number; public: boolean | null },
) {
  const seen = await seenBy(userId, { id, authorId: existing.authorId })
  return refusal(seen, existing, NOT_ALLOWED_TO_EDIT)
}

/**
 * Why a recipe being saved as public can't be, if it can't: it's imported
 * from a site, or a copy someone shared, or its maker has as many public
 * recipes as anyone may. Only making a recipe public counts against the
 * limit, so one that is already public (`existing`) can still be edited.
 */
async function publicRefusal(
  authorId: number,
  saving: { sourceUrl: string; imported?: boolean; sharedBy?: string },
  existing?: { id: number; public: boolean | null },
) {
  const reason = privateReason(saving)
  if (reason) return STAYS_PRIVATE[reason]
  if (existing?.public) return

  const others = await repository.countPublicRecipes(authorId, existing?.id)
  if (others >= MAX_PUBLIC_RECIPES) return PUBLIC_LIMIT_REACHED
}

/**
 * Anyone can read a public recipe. Other recipes are for whoever made or
 * saved them, and their household, who are told whose it is. Whoever made
 * it, and their household, are told they can change it.
 */
export async function getRecipe(id: number, viewerId?: number) {
  const recipe = await repository.findRecipe(id)
  if (!recipe) return
  // Signed out, there's no household to see it through
  if (viewerId === undefined) {
    return recipe.public ? toDetail(recipe) : undefined
  }

  const seen = await seenBy(viewerId, recipe)
  if (!canOpen(seen, recipe)) return
  return toDetail(recipe, seen)
}

/**
 * The recipes, of those with these ids, that someone signed in can open, as
 * getRecipe gives each: read in one query, with their household read once.
 */
export async function getRecipes(
  ids: number[],
  viewerId: number,
): Promise<RecipeDetail[]> {
  if (ids.length === 0) return []
  const people = await householdOf(viewerId)
  const recipes = await repository.findRecipes(
    ids,
    people.map(person => person.userId),
  )
  return recipes.flatMap(recipe => {
    const savers = recipe.savedBy.map(saver => saver.id)
    const seen = seenAmong(viewerId, people, recipe.authorId, savers)
    return canOpen(seen, recipe) ? [toDetail(recipe, seen)] : []
  })
}

/**
 * The recipes someone has to plan with: every one they or anyone in their
 * household saved, each once, oldest first, saying whose it is when it's
 * another member's, and how they can change it.
 */
export async function getLibrary(userId: number): Promise<RecipeSummary[]> {
  const people = await householdOf(userId)
  const recipes = await repository.findSavedBy(
    people.map(person => person.userId),
  )
  return recipes.map(recipe =>
    toSummary(recipe, {
      addedBy: whoseRecipe(
        userId,
        people,
        recipe.authorId,
        recipe.savedBy.map(saver => saver.id),
      ),
      editAs: editingAs(userId, people, recipe.authorId),
    }),
  )
}

export async function findSavedFromSource(userId: number, sourceUrl: string) {
  return sourceUrl
    ? repository.findRecipeBySourceUrl(userId, sourceUrl)
    : undefined
}

/**
 * A recipe saved with a link to a site is marked imported from it, and stays
 * private. One read from photos, or written by hand, is the person's own.
 */
export async function createRecipe(
  userId: number,
  data: RecipeData,
): Promise<RecipeDetail | RecipeFailure> {
  const refused = data.public && (await publicRefusal(userId, data))
  if (refused) return refused

  const { imageUrl, imageId } = await recipeImageService.pictureFor(
    userId,
    data.imageUrl,
  )
  const imported = isSiteLink(data.sourceUrl)
  return toDetail(
    await repository.createRecipe(
      userId,
      { ...data, imageUrl, imported },
      imageId,
    ),
    OWN,
  )
}

// The database's check that a recipe imported from a site isn't public
const IMPORTED_NOT_PUBLIC = 'Recipe_imported_not_public'

/**
 * Saves a recipe as someone who may edit it. When another save, written
 * first, made it public or marked it imported after this one was checked,
 * the database refuses it, and this gives why, changing nothing. Undefined
 * when they may not edit it after all.
 */
async function savingRecipe(
  userId: number,
  authorId: number,
  id: number,
  data: RecipeToSave,
  imageId?: number,
) {
  try {
    return await asEditor(userId, authorId, db =>
      repository.updateRecipe(db, userId, id, data, imageId),
    )
  } catch (error) {
    if (breaksCheck(error, IMPORTED_NOT_PUBLIC)) return STAYS_PRIVATE.imported
    throw error
  }
}

/**
 * Saves changes to a recipe from its maker, or anyone in their household.
 * Only its maker makes it public or private: anyone else's save keeps it as
 * it is. A recipe saved with a link to a site is marked imported, and stays
 * marked once the link is changed or cleared. A copy someone shared stays
 * private, and stays marked as theirs.
 */
export async function updateRecipe(
  userId: number,
  id: number,
  data: RecipeData,
): Promise<RecipeDetail | RecipeFailure> {
  const existing = await repository.findRecipeAccess(id)
  if (!existing) return NOT_FOUND
  const seen = await seenBy(userId, { id, authorId: existing.authorId })
  if (!seen.editAs) return refusal(seen, existing, NOT_ALLOWED_TO_EDIT)

  // Anyone else's save doesn't write whether it's public, so it can't undo
  // what its maker chose while the save waited its turn
  const { public: asked, ...fields } = data
  const byMaker = seen.editAs === 'maker'
  const isPublic = byMaker ? asked : Boolean(existing.public)
  const refused =
    isPublic &&
    (await publicRefusal(
      existing.authorId,
      {
        sourceUrl: data.sourceUrl,
        imported: existing.imported,
        sharedBy: existing.sharedBy,
      },
      { id, public: existing.public },
    ))
  if (refused) return refused

  const [previous, picture] = await Promise.all([
    // Read before the save takes it off, to delete once the save is done
    recipeImageService.photoOn(id),
    recipeImageService.pictureFor(userId, data.imageUrl, id),
  ])
  // A photo that can't be used any more, from a form opened before the photo
  // was changed, leaves the recipe's photo as it is. Only Remove, or a link
  // to another site, takes it off
  const { imageUrl, imageId } =
    data.imageUrl && !picture.imageUrl && previous
      ? { imageUrl: previous.url, imageId: previous.id }
      : picture
  // Never cleared: a link taken off doesn't make a site's recipe theirs
  const marked = isSiteLink(data.sourceUrl) ? { imported: true } : {}
  const saved = await savingRecipe(
    userId,
    existing.authorId,
    id,
    { ...fields, imageUrl, ...(byMaker && { public: asked }), ...marked },
    imageId,
  )
  if (!saved) return leftMeanwhile(userId, id, existing)
  if ('error' in saved) return saved

  // A photo replaced or removed is deleted only once the save has taken it
  // off the recipe, so a save that fails leaves the recipe as it was. The
  // answer doesn't wait for it: Blob can take minutes to give up
  const { recipe, replaced } = saved
  if (replaced) after(() => recipeImageService.deletePhotos([replaced]))
  return toDetail(recipe, seen)
}

/**
 * Puts the photo on a recipe as someone who may edit it, or gives
 * PHOTO_REFUSED, changing nothing, when another save or the cleanup took
 * the photo first. Undefined when they may not edit it after all.
 */
async function replacingPhoto(
  userId: number,
  authorId: number,
  id: number,
  url: string,
  imageId: number,
) {
  try {
    return await asEditor(userId, authorId, db =>
      repository.replacePhoto(db, userId, id, url, imageId),
    )
  } catch (error) {
    if (error instanceof repository.PhotoTaken) return PHOTO_REFUSED
    throw error
  }
}

/**
 * Puts a photo just added on a recipe, changing nothing else, as from the
 * recipe's page: its maker's, or a household member's. It goes on by a full
 * save's rules: the person's own photo, not deleted, and on no other
 * recipe. A photo it replaces is deleted once it's off. A photo that can't
 * go on changes nothing.
 */
export async function setRecipePhoto(
  userId: number,
  id: number,
  url: string,
): Promise<RecipeDetail | RecipeFailure> {
  const existing = await repository.findRecipeAccess(id)
  if (!existing) return NOT_FOUND
  const seen = await seenBy(userId, { id, authorId: existing.authorId })
  if (!seen.editAs) return refusal(seen, existing, NOT_ALLOWED_TO_EDIT)

  // Only a photo kept in Feast Planner. A link to another site's photo is
  // for the edit form
  const { imageId } = await recipeImageService.pictureFor(userId, url, id)
  if (imageId === undefined) return PHOTO_REFUSED

  const saved = await replacingPhoto(
    userId,
    existing.authorId,
    id,
    url,
    imageId,
  )
  if (!saved) return leftMeanwhile(userId, id, existing)
  if ('error' in saved) return saved

  // As with a full save, the answer doesn't wait for Blob
  const { recipe, replaced } = saved
  if (replaced) after(() => recipeImageService.deletePhotos([replaced]))
  return toDetail(recipe, seen)
}

/**
 * Deletes a recipe for its maker. Nobody else can, their household
 * included. Gives why not when it isn't deleted.
 */
export async function deleteRecipe(
  userId: number,
  id: number,
): Promise<RecipeFailure | undefined> {
  const existing = await repository.findRecipeAccess(id)
  if (!existing) return NOT_FOUND
  if (existing.authorId !== userId) {
    const seen = await seenBy(userId, { id, authorId: existing.authorId })
    return refusal(seen, existing, NOT_ALLOWED_TO_DELETE)
  }

  // Deleting the recipe takes its photo off it, and then the photo goes too
  const photo = await recipeImageService.photoOn(id)
  await repository.deleteRecipe(id)
  if (photo) after(() => recipeImageService.deletePhotos([photo]))
}
