'use client'

import { AuthorsPhoto } from './authors-photo'
import { PHOTO_FRAME } from './constants'
import { PagePhoto } from './page-photo'
import type { RecipePhotoProps } from './types'

/**
 * A recipe's photo at the top of its page. Its author, when it has none, can
 * add one right there, such as of the dish just cooked, without going
 * through Edit. Changing or removing a photo is for the edit form.
 */
export function RecipePhoto({
  recipeId,
  imageUrl,
  isAuthor,
}: Readonly<RecipePhotoProps>) {
  if (isAuthor) return <AuthorsPhoto recipeId={recipeId} imageUrl={imageUrl} />
  if (!imageUrl) return

  return (
    <div className={PHOTO_FRAME}>
      <PagePhoto src={imageUrl} />
    </div>
  )
}
