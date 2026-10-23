import { useEffect, useId, useRef, useState } from 'react'
import { Camera, ImagePlus, X } from 'lucide-react'
import { useWatch } from 'react-hook-form'
import { PhotosRead } from './photos-read'
import { useRecipeForm } from './use-recipe-form'
import { Alert, Button } from '@/components/common'
import { RecipePicture } from '@/components/recipe/recipe-picture'
import { usePhotoInputs } from '@/hooks/use-photo-inputs'
import { shrinkRecipePhoto } from '@/utils/recipe-photo'
import {
  type PhotoError,
  photoBytes,
  type ShrunkPhoto,
} from '@/utils/shrink-photo'

type PhotoFieldProps = {
  /** A photo picked here, shown as it is. It's sent when the recipe's saved. */
  picked?: ShrunkPhoto
  /**
   * The photos the recipe was read from, offered while it has no photo. They
   * stay in the browser unless one is picked and the recipe's saved.
   */
  photosRead?: readonly ShrunkPhoto[]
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
 * or tablet, chosen from the device or from the photos the recipe was read
 * from, then changed or removed. A photo picked is only made smaller here,
 * and sent when the recipe's saved, so a form that's cancelled sends nothing.
 */
export function PhotoField({
  picked,
  photosRead = [],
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

  const { takePhoto, choosePhoto, inputs } = usePhotoInputs(prepare)

  // Shrunk again from its own bytes, as a photo read may be bigger than a
  // recipe's photo may be
  const chooseRead = (read: ShrunkPhoto) => prepare(photoBytes(read))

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
      {/* Gone once there's a photo, and back once it's removed */}
      {!photo && photosRead.length > 0 && (
        <PhotosRead photos={photosRead} onChoose={chooseRead} disabled={busy} />
      )}

      <div className='flex flex-wrap gap-2'>
        {/* Only phones and tablets have a camera to open straight away. A
            media query, so it wins over the button's own inline-flex. */}
        {!photo && (
          <Button
            variant='secondary'
            icon={Camera}
            disabled={busy}
            onClick={takePhoto}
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
          onClick={choosePhoto}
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
      {inputs}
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
