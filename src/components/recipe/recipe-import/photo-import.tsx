import { useId, useRef } from 'react'
import { Camera, ImagePlus, PencilLine } from 'lucide-react'
import { PhotoList } from './photo-list'
import { usePhotoImport } from './use-photo-import'
import { photosPhrase, photosReady } from './utils'
import { Alert, Button } from '@/components/common'
import { PHOTO_LIMITS } from '@/constants'
import type { PhotoImportProps } from './types'

/**
 * Reads a recipe from photos of it, such as a cookbook page or a recipe
 * card: taken with the camera on a phone or tablet, or chosen from the
 * device. A recipe over more than one page takes a photo of each. The photos
 * are made smaller first, and only read: the server doesn't keep them. Once
 * read, the browser passes them on, so one can be chosen as the recipe's
 * photo.
 */
export function PhotoImport({
  onImported,
  onManual,
  disabled = false,
  onReading,
}: Readonly<PhotoImportProps>) {
  const headingId = useId()
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const { photos, preparing, reading, error, add, remove, read } =
    usePhotoImport({ onImported, onReading })
  const room = photos.length < PHOTO_LIMITS.count
  const busy = disabled || preparing || reading

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-3'>
      <div>
        <h3 id={headingId} className='font-semibold'>
          From a photo
        </h3>
        <p className='text-sm text-text-secondary'>
          A cookbook page, a recipe card or a handwritten recipe. If it runs
          over more than one page, add a photo of each.
        </p>
      </div>

      {photos.length > 0 && (
        <PhotoList photos={photos} disabled={busy} onRemove={remove} />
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
        aria-label='Take a photo of the recipe'
        onChange={add}
        className='hidden'
      />
      <input
        ref={library}
        type='file'
        accept='image/*'
        multiple
        aria-label='Choose photos of the recipe'
        onChange={add}
        className='hidden'
      />

      {photos.length > 0 && (
        <Button
          size='lg'
          loading={reading}
          disabled={disabled || preparing}
          onClick={read}
          className='w-full'
        >
          {reading
            ? 'Reading recipe…'
            : `Read recipe from ${photosPhrase(photos.length)}`}
        </Button>
      )}
      <p aria-live='polite' className='sr-only'>
        {photos.length > 0 && photosReady(photos.length)}
      </p>
      {reading && (
        <p className='text-sm text-text-secondary'>
          Reading the photo. This can take up to a minute.
        </p>
      )}

      {error && (
        <Alert
          tone='warning'
          action={
            <Button
              variant='secondary'
              size='sm'
              icon={PencilLine}
              onClick={onManual}
            >
              Fill it in manually
            </Button>
          }
        >
          {error}
        </Alert>
      )}
    </section>
  )
}
