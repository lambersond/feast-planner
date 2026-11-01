import type { RecipeData } from '@/schemas/recipe-schema'

export type ShareFailure = {
  error:
    'NOT_FOUND' | 'NOT_ALLOWED' | 'SHARE_LIMIT' | 'SHARE_GONE' | 'OWN_SHARE'
  message: string
}

/**
 * What a share link keeps of a recipe: all its page shows, but its photo,
 * which is kept beside it, and whether it was public, as a copy isn't.
 */
export type Snapshot = Omit<RecipeData, 'imageUrl' | 'public'>

/** A new link, as it's kept. */
export type NewShare = {
  tokenHash: string
  seed: string
  recipeId: number
  sharerId: number
  snapshot: Snapshot
  imageUrl: string
  imported: boolean
  expiresAt: Date
}
