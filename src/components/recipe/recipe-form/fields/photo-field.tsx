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
  /** Called as a photo picked starts and stops being got ready. */
  onPreparing: (preparing: boolean) => void
  /** Why the photo picked wasn't added when the recipe was saved. */
  uploadError?: string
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
  onPreparing,
  uploadError,
  disabled = false,
}: Readonly<PhotoFieldProps>) {
  const { control, setValue } = useRecipeForm()
  const imageUrl = useWatch({ control, name: 'imageUrl' })
  const labelId = useId()
  const hintId = useId()
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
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
  const photo = picked?.preview ?? imageUrl
  const busy = disabled || preparing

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

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // So the same photo can be chosen again
    event.target.value = ''
    if (!file) return

    focusedAtPick.current = document.activeElement
    setError(undefined)
    setPreparing(true)
    onPreparing(true)
    try {
      onPick(await shrinkPhoto(file, RECIPE_PHOTO))
      setReady(true)
    } catch (error_) {
      setReady(false)
      setError(
        error_ instanceof PhotoError
          ? error_.message
          : 'That photo couldn’t be opened. Try another.',
      )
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
      {/* Says something new for each photo picked, even a second one */}
      <p aria-live='polite' className='sr-only'>
        {preparing
          ? 'Getting the photo ready…'
          : picked &&
            ready &&
            'Photo ready. It’s added when you save the recipe.'}
      </p>

      {error && <Alert tone='warning'>{error}</Alert>}
      {uploadError && (
        <div ref={uploadAlert}>
          <Alert tone='error'>{uploadError}</Alert>
        </div>
      )}
    </div>
  )
}
