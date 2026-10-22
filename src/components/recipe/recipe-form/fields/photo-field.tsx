import { type ChangeEvent, useEffect, useId, useRef, useState } from 'react'
import { Camera, ImagePlus, X } from 'lucide-react'
import { useWatch } from 'react-hook-form'
import { useRecipeForm } from './use-recipe-form'
import { Alert, Button } from '@/components/common'
import { RecipePicture } from '@/components/recipe/recipe-picture'
import {
  PhotoError,
  RECIPE_PHOTO,
  type ShrunkPhoto,
  shrinkPhoto,
} from '@/utils/shrink-photo'

type PhotoFieldProps = {
  /** A photo picked here, shown as it is. It's sent when the recipe's saved. */
  picked?: ShrunkPhoto
  onPick: (photo: ShrunkPhoto) => void
  /** Called as the photo's removed, so one picked isn't sent after all. */
  onRemove: VoidFunction
  /** While the recipe's saving, so the photo can't change as it's sent. */
  disabled?: boolean
}

/**
 * The recipe's photo, in the card's shape: taken with the camera on a phone
 * or tablet, or chosen from the device, then changed or removed. A photo
 * picked is only made smaller here, and sent when the recipe's saved, so a
 * form that's cancelled sends nothing.
 */
export function PhotoField({
  picked,
  onPick,
  onRemove,
  disabled = false,
}: Readonly<PhotoFieldProps>) {
  const { control, setValue } = useRecipeForm()
  const imageUrl = useWatch({ control, name: 'imageUrl' })
  const labelId = useId()
  const hintId = useId()
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const removed = useRef(false)
  const [preparing, setPreparing] = useState(false)
  const [error, setError] = useState<string>()
  const photo = picked?.preview ?? imageUrl
  const busy = disabled || preparing

  // The Remove button goes with the photo, so focus moves to Choose a photo
  useEffect(() => {
    if (!removed.current) return
    removed.current = false
    chooseButton.current?.focus()
  })

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // So the same photo can be chosen again
    event.target.value = ''
    if (!file) return

    setError(undefined)
    setPreparing(true)
    try {
      onPick(await shrinkPhoto(file, RECIPE_PHOTO))
    } catch (error_) {
      setError(
        error_ instanceof PhotoError
          ? error_.message
          : 'That photo couldn’t be opened. Try another.',
      )
    }
    setPreparing(false)
  }

  const remove = () => {
    setError(undefined)
    onRemove()
    setValue('imageUrl', '', { shouldDirty: true })
    removed.current = true
  }

  return (
    <div
      role='group'
      aria-labelledby={labelId}
      aria-describedby={hintId}
      className='flex flex-col gap-2'
    >
      <p id={labelId} className='text-sm font-semibold text-text-secondary'>
        Photo
      </p>
      {photo && (
        <div className='relative grid aspect-3/2 w-full place-items-center overflow-hidden rounded-xl bg-tertiary text-text-tertiary sm:max-w-sm'>
          <RecipePicture
            src={photo}
            alt='Recipe photo'
            sizes='(min-width: 640px) 384px, 100vw'
            iconClassName='size-12'
          />
        </div>
      )}

      <div className='flex flex-wrap gap-2'>
        {/* Only phones and tablets have a camera to open straight away. A
            media query, so it wins over the button's own inline-flex. */}
        {!photo && (
          <Button
            variant='secondary'
            icon={Camera}
            disabled={busy}
            onClick={() => camera.current?.click()}
            className='not-pointer-coarse:hidden'
          >
            Take a photo
          </Button>
        )}
        <Button
          ref={chooseButton}
          variant='secondary'
          icon={ImagePlus}
          disabled={busy}
          loading={preparing}
          onClick={() => library.current?.click()}
        >
          {photo ? 'Change photo' : 'Choose a photo'}
        </Button>
        {photo && (
          <Button variant='secondary' icon={X} disabled={busy} onClick={remove}>
            Remove photo
          </Button>
        )}
      </div>
      {/* Opened by the buttons above, so hidden from everyone */}
      <input
        ref={camera}
        type='file'
        accept='image/*'
        capture='environment'
        aria-label='Take a photo for the recipe'
        onChange={pick}
        className='hidden'
      />
      <input
        ref={library}
        type='file'
        accept='image/*'
        aria-label='Choose a photo for the recipe'
        onChange={pick}
        className='hidden'
      />
      {/* An upright photo loses half its height on the card */}
      <p id={hintId} className='text-xs text-text-secondary'>
        Hold your phone sideways for the best fit.
      </p>
      <p aria-live='polite' className='sr-only'>
        {picked && 'Photo ready. It’s added when you save the recipe.'}
      </p>

      {error && <Alert tone='warning'>{error}</Alert>}
    </div>
  )
}
