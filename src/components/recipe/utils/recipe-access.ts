import { privateReason } from '@/utils/stays-private'
import type { RecipeDetail, RecipeSummary } from '@/schemas/types'
import type { PrivateReason } from '@/utils/types'

// What its maker is told where they'd make a recipe public
const WHY_PRIVATE: Record<PrivateReason, string> = {
  imported: 'Imported from a site, so it stays private.',
  shared: 'Shared with you, so it stays private.',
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
