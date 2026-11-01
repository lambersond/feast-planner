import { useEffect, useRef, useState } from 'react'
import { shrinkRecipePhoto } from '../../utils/recipe-photo'
import { useRecipeForm } from './use-recipe-form'
import type { PhotoFieldProps } from './types'
import type { PhotoError } from '@/utils/shrink-photo'

/**
 * Getting a photo picked for the recipe ready, and removing it, moving
 * focus to `chooseButton` as the buttons around it come and go, and to
 * `uploadAlert` when the photo wasn't added.
 */
export function usePhotoField({
  picked,
  onPick,
  onRemove,
  onPreparing,
  uploadError,
}: Omit<PhotoFieldProps, 'photosRead' | 'disabled'>) {
  const { setValue } = useRecipeForm()
  const chooseButton = useRef<HTMLButtonElement>(null)
  const uploadAlert = useRef<HTMLDivElement>(null)
  const removed = useRef(false)
  const picking = useRef(false)
  // Where focus was as the photo came back. Safari focuses no button that's
  // clicked or tapped, so it can still be on the form
  const focusedAtPick = useRef<Element | null>(null)
  const [preparing, setPreparing] = useState(false)
  // Whether the last photo picked opened
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string>()

  // Remove goes with the photo, and Take a photo once there's one. Choose a
  // photo is turned off while one's got ready, which browsers take its focus
  // from. So focus moves to Choose or Change photo, unless it went elsewhere.
  useEffect(() => {
    const active = document.activeElement
    const lost =
      !active ||
      active === document.body ||
      active === focusedAtPick.current ||
      !active.isConnected ||
      (active as HTMLButtonElement).disabled === true
    if (removed.current || (picking.current && lost)) {
      chooseButton.current?.focus()
    }
    removed.current = false
    picking.current = false
  })

  // Save is at the foot of the form, far from the photo
  useEffect(() => {
    if (uploadError) uploadAlert.current?.scrollIntoView({ block: 'nearest' })
  }, [uploadError])

  // Made the size a recipe's photo may be, wherever it came from
  const prepare = async (file: Blob) => {
    focusedAtPick.current = document.activeElement
    setError(undefined)
    setPreparing(true)
    onPreparing(true)
    try {
      onPick(await shrinkRecipePhoto(file))
      setReady(true)
    } catch (error_) {
      setReady(false)
      // shrinkRecipePhoto only throws a PhotoError, saying why
      setError((error_ as PhotoError).message)
    }
    picking.current = true
    setPreparing(false)
    onPreparing(false)
  }

  const remove = () => {
    setError(undefined)
    onRemove()
    // A photo picked over the recipe's own goes back to it, to keep or remove
    if (!picked) setValue('imageUrl', '', { shouldDirty: true })
    removed.current = true
  }

  return { preparing, ready, error, chooseButton, uploadAlert, prepare, remove }
}
