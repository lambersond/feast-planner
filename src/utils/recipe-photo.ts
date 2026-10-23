import {
  PhotoError,
  photoBytes,
  RECIPE_PHOTO,
  type ShrunkPhoto,
  shrinkPhoto,
} from './shrink-photo'
import type { RecipeDetail } from '@/schemas/recipe-schema'

/**
 * A photo picked for a recipe, with its address once Feast Planner keeps it,
 * so trying again doesn't send it twice.
 */
export type PickedPhoto = ShrunkPhoto & { url?: string }

/** Why a photo wasn't added, to show as it is, with the answer's status. */
export class PhotoUploadError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'PhotoUploadError'
  }
}

/**
 * A photo picked for a recipe, made the size Feast Planner keeps. Throws a
 * PhotoError saying why when it can't be got ready, whatever went wrong.
 */
export async function shrinkRecipePhoto(file: Blob): Promise<ShrunkPhoto> {
  try {
    return await shrinkPhoto(file, RECIPE_PHOTO)
  } catch (error) {
    if (error instanceof PhotoError) throw error
    throw new PhotoError('That photo couldn’t be opened. Try another.')
  }
}

/** Feast Planner keeps the photo, as JPEG bytes, and says where it is. */
export async function uploadRecipePhoto(
  photo: ShrunkPhoto,
  signal?: AbortSignal,
): Promise<string> {
  const response = await fetch('/api/recipe/photo', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'image/jpeg' },
    body: photoBytes(photo),
    signal,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || typeof body.url !== 'string') {
    throw new PhotoUploadError(
      body.message ?? 'The photo couldn’t be added. Try again.',
      response.status,
    )
  }
  return body.url
}

/**
 * Puts a photo Feast Planner keeps on the person's recipe, and gives the
 * recipe. A 422 means that photo can't go on it, so trying again needs it
 * sent afresh.
 */
export async function attachRecipePhoto(
  recipeId: number,
  url: string,
): Promise<RecipeDetail> {
  const response = await fetch(`/api/recipe/${recipeId}/photo`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url }),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new PhotoUploadError(
      body.message ?? 'The photo couldn’t be added. Try again.',
      response.status,
    )
  }
  return body as RecipeDetail
}
