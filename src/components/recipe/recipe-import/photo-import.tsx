import { useId, useRef } from 'react'
import { PencilLine } from 'lucide-react'
import { AllWaysButton } from './all-ways-button'
import { useArrivalFocus } from './use-arrival-focus'
import { usePhotoImport } from './use-photo-import'
import { Alert, Button, PhotoPicker, photosPhrase } from '@/components/common'
import { PHOTO_LIMITS } from '@/constants'
import type { PhotoImportProps } from './types'

/**
 * Reads a recipe from photos of it, such as a cookbook page or a recipe
 * card: taken with the camera on a phone or tablet, or chosen from the
 * device. A recipe over more than one page takes a photo of each. The photos
 * are made smaller first, and only read: the server doesn't keep them. Once
 * read, the browser passes them on, so one can be chosen as the recipe's
 * photo. The heading takes the focus on arrival, and why the photos
 * couldn't be read takes it as it shows. While they're read, the tiles wait.
 */
export function PhotoImport({
  onImported,
  onManual,
  onAllWays,
}: Readonly<PhotoImportProps>) {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const { photos, preparing, reading, error, errorRef, add, remove, read } =
    usePhotoImport({ onImported })
  useArrivalFocus(() => headingRef.current)

  return (
    <div className='flex flex-col gap-3'>
      <AllWaysButton disabled={reading} onClick={onAllWays} />
      <section aria-labelledby={headingId} className='flex flex-col gap-4'>
        <div>
          <h3
            id={headingId}
            ref={headingRef}
            tabIndex={-1}
            className='text-xl font-bold outline-none'
          >
            Photos
          </h3>
          <p className='text-sm text-text-secondary'>
            {`Add a photo of each page, up to ${PHOTO_LIMITS.count}.`}
          </p>
        </div>

        <PhotoPicker
          photos={photos}
          preparing={preparing}
          disabled={reading}
          onAdd={add}
          onRemove={remove}
          subject='the recipe'
        />

        {photos.length > 0 && (
          <Button
            size='lg'
            loading={reading}
            disabled={preparing}
            onClick={read}
            className='w-full'
          >
            {reading
              ? 'Reading recipe…'
              : `Read recipe from ${photosPhrase(photos.length)}`}
          </Button>
        )}
        {/* Out of the column while it says nothing, yet still there, so
            what it says next is heard */}
        <p role='status' className='text-sm text-text-secondary empty:sr-only'>
          {reading ? 'Reading the photo. This can take up to a minute.' : ''}
        </p>

        {error && (
          <div ref={errorRef} tabIndex={-1} className='outline-none'>
            <Alert
              tone='warning'
              action={
                <Button
                  variant='secondary'
                  size='sm'
                  icon={PencilLine}
                  onClick={onManual}
                  className='min-h-11'
                >
                  Write it yourself
                </Button>
              }
            >
              {error}
            </Alert>
          </div>
        )}
      </section>
    </div>
  )
}
