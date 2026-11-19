import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSetPhotoBusy } from '../hooks/use-photo-busy'
import { usePhotoInputs } from '../photo-inputs'
import {
  attachRecipePhoto,
  PhotoUploadError,
  shrinkRecipePhoto,
  uploadRecipePhoto,
} from '../utils/recipe-photo'
import { useDataApis } from '@/hooks/use-recipes'
import { failureMessage } from '@/utils/error-message'
import { PhotoError } from '@/utils/shrink-photo'
import type { Adding } from './types'
import type { PickedPhoto } from '../utils/types'

function problemWith(error: unknown) {
  return error instanceof PhotoError || error instanceof PhotoUploadError
    ? error.message
    : failureMessage(
        error,
        'The photo couldn’t be saved. Check your connection.',
      )
}

/**
 * Whether focus is still on the photo, or went with a button that's gone or
 * turned off, so it can move on. Not when the person moved it elsewhere.
 */
function focusIsIn(frame: HTMLElement | null) {
  const active = document.activeElement
  return (
    !active ||
    active === document.body ||
    !active.isConnected ||
    (active as HTMLButtonElement).disabled === true ||
    Boolean(frame?.contains(active))
  )
}

/**
 * Adding a photo to a recipe from its page, for its author or anyone in
 * their household, saved as soon as it's picked, changing nothing else
 * about the recipe. Focus moves on with it, through `frame`, `chooseButton`
 * and `retryButton`.
 */
export function useAddPhoto(recipeId: number, imageUrl: string) {
  const router = useRouter()
  const { replaceRecipe } = useDataApis()
  const setBusy = useSetPhotoBusy()
  const frame = useRef<HTMLDivElement>(null)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const [adding, setAdding] = useState<Adding>()
  // The photo the page showed last, to notice it change
  const [pagePhoto, setPagePhoto] = useState(imageUrl)

  // A photo added here stays under the page's copy while that loads. Any
  // other change, such as the photo removed in the edit form, starts afresh
  if (imageUrl !== pagePhoto) {
    setPagePhoto(imageUrl)
    if (adding?.step !== 'saved' || adding.photo.url !== imageUrl) {
      setAdding(undefined)
    }
  }

  const step = adding?.step

  // Edit waits until the page has the photo, or its form would open without
  // it, and saving that would take the photo off again
  const busy =
    step === 'preparing' ||
    step === 'saving' ||
    (adding?.step === 'saved' && imageUrl !== adding.photo.url)
  useEffect(() => {
    setBusy(busy)
    return () => setBusy(false)
  }, [busy, setBusy])

  // The buttons go as the photo's sent, so focus moves to the photo. If
  // it's not added, it moves to what can be done next
  useEffect(() => {
    if (!focusIsIn(frame.current)) return
    if (step === 'saving') frame.current?.focus()
    if (step === 'failed') {
      const next = retryButton.current ?? chooseButton.current
      next?.focus()
    }
  }, [step])

  // Sent once: trying again reuses the photo kept, unless the recipe can't
  // take it, when it's sent afresh
  const save = async (photo: PickedPhoto) => {
    setAdding({ step: 'saving', photo })
    let { url } = photo
    try {
      url ??= await uploadRecipePhoto(photo)
      const recipe = await attachRecipePhoto(recipeId, url)
      setAdding({ step: 'saved', photo: { ...photo, url: recipe.imageUrl } })
      // The recipe list shows it too, and the page gets it from the server
      replaceRecipe(recipe)
      router.refresh()
    } catch (error) {
      const refused = error instanceof PhotoUploadError && error.status === 422
      setAdding({
        step: 'failed',
        photo: { ...photo, url: refused ? undefined : url },
        message: problemWith(error),
      })
    }
  }

  const pick = async (file: File) => {
    setAdding({ step: 'preparing' })
    const photo = await shrinkRecipePhoto(file).catch((error: unknown) => {
      setAdding({ step: 'failed', message: problemWith(error) })
    })
    if (photo) await save(photo)
  }

  const { takePhoto, choosePhoto, inputs } = usePhotoInputs(pick)
  const picked = adding && 'photo' in adding ? adding.photo : undefined

  return {
    adding,
    picked,
    frame,
    chooseButton,
    retryButton,
    save,
    takePhoto,
    choosePhoto,
    inputs,
  }
}
