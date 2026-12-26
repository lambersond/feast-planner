import { useId } from 'react'
import { PencilLine } from 'lucide-react'
import { usePhotoImport } from './use-photo-import'
import { Alert, Button, PhotoPicker, photosPhrase } from '@/components/common'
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
  const { photos, preparing, reading, error, add, remove, read } =
    usePhotoImport({ onImported, onReading })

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

      <PhotoPicker
        photos={photos}
        preparing={preparing}
        disabled={disabled || reading}
        onAdd={add}
        onRemove={remove}
        subject='the recipe'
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
