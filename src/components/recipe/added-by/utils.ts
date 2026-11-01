import type { RecipeSummary } from '@/schemas/types'

/** Whose a recipe is, such as "Sam’s", by the member it came from. */
export const whose = (addedBy: string) => `${addedBy}’s`

/**
 * Whether a recipe is another household member's. Only who added it can
 * edit or delete it, make it public or private, or change its photo.
 */
export const isAnotherMembers = (recipe: Pick<RecipeSummary, 'addedBy'>) =>
  Boolean(recipe.addedBy)
