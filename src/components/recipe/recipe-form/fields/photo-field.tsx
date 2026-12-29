import { useId } from 'react'
import { Camera, ImagePlus, X } from 'lucide-react'
import { useWatch } from 'react-hook-form'
import { PhotoInputs, usePhotoInputs } from '../../photo-inputs'
import { RecipePicture } from '../../recipe-picture'
import { PhotosRead } from './photos-read'
import { usePhotoField } from './use-photo-field'
import { useRecipeForm } from './use-recipe-form'
import { Alert, Button } from '@/components/common'
import { TOUCH } from '@/constants'
import { useMediaQuery } from '@/hooks/use-media-query'
import { photoBytes } from '@/utils/shrink-photo'
import type { PhotoFieldProps } from './types'
import type { ShrunkPhoto } from '@/utils/types'

/**
 * The recipe's photo, in the card's shape: taken with the camera on a phone
 * or tablet, chosen from the device or from the photos the recipe was read
 * from, then changed or removed. A photo picked is only made smaller here,
 * and sent when the recipe's saved, so a form that's cancelled sends nothing.
 * Shown small beside its buttons on a phone, and above them on a computer.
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
  // An upright photo loses half its height on the card, and only a phone or
  // tablet takes one upright. Left out rather than hidden, which would still
  // describe the group.
  const showHint = useMediaQuery(TOUCH) && !photo

  // Shrunk again from its own bytes, as a photo read may be bigger than a
  // recipe's photo may be
  const chooseRead = (read: ShrunkPhoto) => prepare(photoBytes(read))

  const status = preparing
    ? 'Getting the photo ready…'
    : picked && ready && 'Photo ready. It’s added when you save the recipe.'

  // On a computer, 13rem (208px) wide, enough for Change photo and Remove
  // side by side. The photo's sizes hint gives the same widths.
  return (
    <div
      role='group'
      aria-labelledby={labelId}
      aria-describedby={showHint ? hintId : undefined}
      className='flex flex-col gap-2 sm:w-52'
    >
      <p id={labelId} className='text-sm font-semibold text-text-secondary'>
        Photo
      </p>
      {/* Gone once there's a photo, and back once it's removed */}
      {!photo && photosRead.length > 0 && (
        <PhotosRead photos={photosRead} onChoose={chooseRead} disabled={busy} />
      )}

      <div className='flex items-center gap-3.5 sm:flex-col sm:items-start sm:gap-2.5'>
        {photo && (
          <div className='relative grid aspect-3/2 w-33 shrink-0 place-items-center overflow-hidden rounded-xl bg-tertiary text-text-tertiary sm:w-full'>
            <RecipePicture
              src={photo}
              alt='Recipe photo'
              sizes='(min-width: 640px) 208px, 132px'
              iconClassName='size-8'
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
          {/* Square, its icon in place of the words. Its own padding would
              leave the icon no room. */}
          {photo && (
            <Button
              variant='secondary'
              icon={X}
              aria-label='Remove photo'
              disabled={busy}
              onClick={remove}
              className='w-11 px-0!'
            />
          )}
        </div>
      </div>
      {/* Opened by the buttons above, so hidden from everyone */}
      <PhotoInputs {...inputs} />
      {showHint && (
        <p id={hintId} className='text-xs text-text-secondary'>
          Hold your phone sideways for the best fit.
        </p>
      )}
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
