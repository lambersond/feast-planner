import { useEffect, useRef, useState } from 'react'
import { PhotoUploadError, uploadRecipePhoto } from '../utils/recipe-photo'
import { failureMessage } from '@/utils/error-message'
import type { PickedPhoto } from '../utils/types'
import type { RecipeData } from '@/schemas/recipe-schema'
import type { RecipeDetail } from '@/schemas/types'

/**
 * Saves the recipe, sending a photo picked for it first, and says why when
 * the recipe wasn't saved or its photo wasn't added, calling `onPhotoError`
 * then, so the photo can be shown. `preparing` holds off saving while the
 * photo just picked is got ready.
 */
export function useSaveRecipe(
  recipeId: number | undefined,
  onSaved: (recipe: RecipeDetail) => void,
  onPhotoError: VoidFunction,
) {
  const [saveError, setSaveError] = useState<string>()
  const [picked, setPicked] = useState<PickedPhoto>()
  // Why the photo picked wasn't added, shown with it
  const [photoError, setPhotoError] = useState<string>()
  const [preparing, setPreparing] = useState(false)
  const saving = useRef<AbortController>(null)

  // Closed while it saves, with Cancel, Start over or the modal's Close, the
  // form stops: a photo still being sent doesn't save the recipe after all
  useEffect(() => () => saving.current?.abort(), [])

  // Nothing's saved, and a photo that wasn't added is still there to try
  const fail = (error: unknown) => {
    if (error instanceof PhotoUploadError) {
      setPhotoError(error.message)
      onPhotoError()
      return
    }
    setSaveError(
      failureMessage(
        error,
        'The recipe couldn’t be saved. Check your connection.',
      ),
    )
  }

  const save = async (recipe: RecipeData) => {
    // Not without the photo just picked, which isn't ready yet
    if (preparing) return
    setSaveError(undefined)
    setPhotoError(undefined)
    const controller = new AbortController()
    saving.current = controller
    const { signal } = controller
    try {
      // A photo picked goes first, so the recipe saves with its address
      let { imageUrl } = recipe
      if (picked) {
        imageUrl = picked.url ?? (await uploadRecipePhoto(picked, signal))
        if (signal.aborted) return
        // Sent once: trying again after the recipe fails to save reuses it.
        // Its preview stays, as showing the kept copy would cost an image
        // optimization nobody sees
        if (!picked.url) setPicked({ ...picked, url: imageUrl })
      }

      const response = await fetch(
        recipeId ? `/api/recipe/${recipeId}` : '/api/recipe',
        {
          method: recipeId ? 'PUT' : 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...recipe, imageUrl }),
          // Not stopped once it's sent, as the server saves it even so
        },
      )
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (signal.aborted) return
        setSaveError(body.message ?? 'The recipe couldn’t be saved. Try again.')
        return
      }
      // Even once the form's closed, so the lists and drafts show it's saved
      onSaved(body as RecipeDetail)
    } catch (error) {
      if (!signal.aborted) fail(error)
    }
  }

  const pickPhoto = (photo: PickedPhoto) => {
    setPhotoError(undefined)
    setPicked(photo)
  }

  const removePhoto = () => {
    setPhotoError(undefined)
    setPicked(undefined)
  }

  return {
    save,
    saveError,
    picked,
    photoError,
    preparing,
    setPreparing,
    pickPhoto,
    removePhoto,
  }
}
