import { privateReason } from '@/utils/stays-private'
import type { RecipeDetail, RecipeSummary } from '@/schemas/types'
import type { PrivateReason } from '@/utils/types'

/**
 * What its maker sees beside a lock where they'd make a recipe public, when
 * it can't be: imported from a site, or a copy someone shared.
 */
export const STAYS_PRIVATE_LABEL = 'Imported'

// Why, as its maker is told when they ask
const WHY_PRIVATE: Record<PrivateReason, string> = {
  imported:
    'Locked because it was imported from another site, so it stays private.',
  shared:
    'Locked because it’s a copy someone shared with you, so it stays private.',
}

// What the recipe form says in place of the Public switch
const PRIVATE_LINE: Record<PrivateReason, string> = {
  imported: 'Stays private. It comes from another site.',
  shared: 'Stays private. It’s a copy someone shared with you.',
}

/**
 * Whether the person can edit a recipe and change its photo: one they
 * made, or one someone in their household made.
 */
export const canEdit = (recipe: Pick<RecipeSummary, 'editAs'>) =>
  recipe.editAs !== undefined

/**
 * Whether the person made a recipe. Only they can delete it, or make it
 * public or private.
 */
export const isMaker = (recipe: Pick<RecipeSummary, 'editAs'>) =>
  recipe.editAs === 'maker'

/**
 * Whether the person can share a copy of a recipe with a link: one they
 * made, private or public, or a public one they saved, which is in their
 * library (`inLibrary`) as theirs rather than a household member's. Its
 * maker shares one a member made.
 */
export const canShare = (
  recipe: Pick<RecipeSummary, 'editAs' | 'public' | 'addedBy'>,
  inLibrary: boolean,
) => isMaker(recipe) || (Boolean(recipe.public) && inLibrary && !recipe.addedBy)

/** Why a recipe stays private, if it can't be public, as its maker is told. */
export function whyPrivate(
  recipe: Partial<Pick<RecipeDetail, 'imported' | 'sourceUrl' | 'sharedBy'>>,
) {
  const reason = privateReason(recipe)
  return reason && WHY_PRIVATE[reason]
}

/**
 * That a recipe stays private, and why, if it can't be public, as its maker
 * reads it where they'd otherwise make it public.
 */
export function privateLine(
  recipe: Partial<Pick<RecipeDetail, 'imported' | 'sourceUrl' | 'sharedBy'>>,
) {
  const reason = privateReason(recipe)
  return reason && PRIVATE_LINE[reason]
}
