import { useId } from 'react'
import { Camera, ImagePlus, X } from 'lucide-react'
import { useWatch } from 'react-hook-form'
import { PhotoInputs, usePhotoInputs } from '../../photo-inputs'
import { RecipePicture } from '../../recipe-picture'
import { PhotosRead } from './photos-read'
import { usePhotoField } from './use-photo-field'
import { useRecipeForm } from './use-recipe-form'
import { Alert, Button } from '@/components/common'
import { photoBytes } from '@/utils/shrink-photo'
import type { PhotoFieldProps } from './types'
import type { ShrunkPhoto } from '@/utils/types'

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
  const { control } = useRecipeForm()
  const imageUrl = useWatch({ control, name: 'imageUrl' })
  const labelId = useId()
  const hintId = useId()
  const {
    preparing,
    ready,
    error,
    chooseButton,
    uploadAlert,
    prepare,
    remove,
  } = usePhotoField({ picked, onPick, onRemove, onPreparing, uploadError })
  const { takePhoto, choosePhoto, inputs } = usePhotoInputs(prepare)
  const photo = picked?.preview ?? imageUrl
  const busy = disabled || preparing

  // Shrunk again from its own bytes, as a photo read may be bigger than a
  // recipe's photo may be
  const chooseRead = (read: ShrunkPhoto) => prepare(photoBytes(read))

  const status = preparing
    ? 'Getting the photo ready…'
    : picked && ready && 'Photo ready. It’s added when you save the recipe.'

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
      <PhotoInputs {...inputs} />
      {/* An upright photo loses half its height on the card */}
      <p id={hintId} className='text-xs text-text-secondary'>
        Hold your phone sideways for the best fit.
      </p>
      {/* Says something new for each photo picked, even a second one */}
      <p aria-live='polite' className='sr-only'>
        {status}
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
