'use client'

import { AuthorsPhoto } from './authors-photo'
import { ShownPhoto } from './shown-photo'
import type { RecipePhotoProps } from './types'

/**
 * A recipe's photo at the top of its page. Its author, or anyone in their
 * household, can add one right there when it has none, such as of the dish
 * just cooked, without going through Edit. Changing or removing a photo is
 * for the edit form.
 */
export function RecipePhoto({
  recipeId,
  imageUrl,
  canEdit,
}: Readonly<RecipePhotoProps>) {
  if (canEdit) return <AuthorsPhoto recipeId={recipeId} imageUrl={imageUrl} />
  return <ShownPhoto src={imageUrl} />
}
