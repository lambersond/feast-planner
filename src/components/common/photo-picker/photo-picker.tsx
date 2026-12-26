import { useRef } from 'react'
import { Camera, ImagePlus } from 'lucide-react'
import { Button } from '../button'
import { PhotoList } from './photo-list'
import { photosReady } from './utils'
import { PHOTO_LIMITS } from '@/constants'
import type { PhotoPickerProps } from './types'

/**
 * The photos to read, each with a way to take it out, and buttons to take
 * more with the camera on a phone or tablet, or choose them from the
 * device, up to the most that can be read at once. Its parts go in the
 * caller's column, which spaces them, before what reads the photos.
 */
export function PhotoPicker({
  photos,
  preparing,
  disabled,
  onAdd,
  onRemove,
  subject,
}: Readonly<PhotoPickerProps>) {
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const room = photos.length < PHOTO_LIMITS.count
  const busy = disabled || preparing

  return (
    <>
      {photos.length > 0 && (
        <PhotoList photos={photos} disabled={busy} onRemove={onRemove} />
      )}

      <div className='flex flex-wrap gap-2'>
        {/* Only phones and tablets have a camera to open straight away. A
            media query, so it wins over the button's own inline-flex. */}
        {room && (
          <Button
            variant='secondary'
            icon={Camera}
            disabled={busy}
            onClick={() => camera.current?.click()}
            className='not-pointer-coarse:hidden'
          >
            {photos.length > 0 ? 'Take another' : 'Take a photo'}
          </Button>
        )}
        {room && (
          <Button
            variant='secondary'
            icon={ImagePlus}
            disabled={busy}
            loading={preparing}
            onClick={() => library.current?.click()}
          >
            {photos.length > 0 ? 'Add a photo' : 'Choose photos'}
          </Button>
        )}
      </div>
      {/* Opened by the buttons above, so hidden from everyone */}
      <input
        ref={camera}
        type='file'
        accept='image/*'
        capture='environment'
        aria-label={`Take a photo of ${subject}`}
        onChange={onAdd}
        className='hidden'
      />
      <input
        ref={library}
        type='file'
        accept='image/*'
        multiple
        aria-label={`Choose photos of ${subject}`}
        onChange={onAdd}
        className='hidden'
      />
      <p aria-live='polite' className='sr-only'>
        {photos.length > 0 && photosReady(photos.length)}
      </p>
    </>
  )
}
