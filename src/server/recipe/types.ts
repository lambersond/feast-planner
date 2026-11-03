import type { RecipeData } from '@/schemas/recipe-schema'
import type { RecipeDetail } from '@/schemas/types'

/** Someone whose recipes the person sees, by the name they go by. */
export type Person = { userId: number; firstName: string }

/** How someone can change a recipe: as its maker, or as a member of their household. */
export type EditAs = NonNullable<RecipeDetail['editAs']>

/** How a recipe looks to the person asking: whose it is, and how they can change it. */
export type Seen = Pick<RecipeDetail, 'addedBy' | 'editAs'>

/**
 * What a save writes: the recipe as validated, and, when it's imported from
 * a site, its mark, which a save never clears. Whether it's public is left
 * out of a save that keeps it as the recipe has it.
 */
export type RecipeToSave = Omit<RecipeData, 'public'> & {
  public?: boolean
  imported?: boolean
}

/**
 * What marks a copy someone adds from a share link: the link's id, and who
 * shared it, by their first name.
 */
export type CopyOf = { shareId: number; sharedBy: string }

export type RecipeFailure = {
  error:
    | 'NOT_FOUND'
    | 'NOT_ALLOWED'
    | 'PUBLIC_LIMIT_REACHED'
    | 'STAYS_PRIVATE'
    | 'PHOTO_REFUSED'
  message: string
}

/** The tags a recipe is to have in place of its own. */
export type TagChange = { id: number; tags: string[] }
