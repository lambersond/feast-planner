import { type ChangeEvent, useId, useRef, useState } from 'react'
import { Camera, ImagePlus, PencilLine, X } from 'lucide-react'
import Image from 'next/image'
import { Alert, Button } from '@/components/common'
import { PHOTO_LIMITS } from '@/constants'
import { PHOTO_DATA_LIMITS } from '@/schemas/recipe-schema'
import { PhotoError, type ShrunkPhoto, shrinkPhoto } from '@/utils/shrink-photo'
import type { ImportedRecipe } from './types'

type Photo = ShrunkPhoto & { id: number }

type PhotoImportProps = {
  /** With the photos it was read from, to offer as the recipe's photo. */
  onImported: (result: ImportedRecipe, photosRead: ShrunkPhoto[]) => void
  onManual: () => void
  /** Whether a link is being read, so photos wait. */
  disabled?: boolean
  /** Called as photos start and stop being read. */
  onReading?: (reading: boolean) => void
}

const photosPhrase = (count: number) =>
  count === 1 ? 'photo' : `${count} photos`

let nextId = 1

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
  const [photos, setPhotos] = useState<Photo[]>([])
  const [preparing, setPreparing] = useState(false)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState<string>()
  const room = photos.length < PHOTO_LIMITS.count
  const busy = disabled || preparing || reading

  const add = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])]
    // So the same photo can be chosen again
    event.target.value = ''
    if (files.length === 0) return

    setError(undefined)
    const space = PHOTO_LIMITS.count - photos.length
    if (files.length > space) {
      setError(`Add up to ${PHOTO_LIMITS.count} photos.`)
      return
    }

    setPreparing(true)
    try {
      const ready = await Promise.all(files.map(file => shrinkPhoto(file)))
      setPhotos(current => [
        ...current,
        ...ready.map(photo => ({ ...photo, id: nextId++ })),
      ])
    } catch (error_) {
      setError(
        error_ instanceof PhotoError
          ? error_.message
          : 'That photo couldn’t be opened. Try another.',
      )
    }
    setPreparing(false)
  }

  const remove = (id: number) => {
    setError(undefined)
    setPhotos(current => current.filter(photo => photo.id !== id))
  }

  const read = async () => {
    const size = photos.reduce((total, photo) => total + photo.data.length, 0)
    if (size > PHOTO_DATA_LIMITS.total) {
      setError('Those photos are too big to read together. Try fewer.')
      return
    }

    setError(undefined)
    setReading(true)
    onReading?.(true)
    try {
      const response = await fetch('/api/recipe/import/photo', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          photos: photos.map(({ type, data }) => ({ type, data })),
        }),
      })
      const body = await response.json().catch(() => ({}))
      if (response.ok) {
        onImported(
          body as ImportedRecipe,
          photos.map(({ type, data, preview }) => ({ type, data, preview })),
        )
        return
      }
      setError(body.message ?? 'That photo couldn’t be read. Try again.')
    } catch {
      setError('Feast Planner couldn’t be reached. Check your connection.')
    } finally {
      setReading(false)
      onReading?.(false)
    }
  }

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
        <ol aria-label='Photos to read' className='flex flex-wrap gap-3'>
          {photos.map((photo, index) => (
            <li key={photo.id} className='relative'>
              <Image
                src={photo.preview}
                alt={`Photo ${index + 1}`}
                width={80}
                height={80}
                unoptimized
                className='size-20 rounded-xl border border-border-light object-cover'
              />
              <button
                type='button'
                aria-label={`Remove photo ${index + 1}`}
                disabled={busy}
                onClick={() => remove(photo.id)}
                className='absolute -top-2 -right-2 grid size-7 cursor-pointer place-items-center rounded-full border border-border-dark bg-paper text-text-secondary shadow-card transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed'
              >
                <X aria-hidden className='size-4' />
              </button>
            </li>
          ))}
        </ol>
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
        {photos.length > 0 &&
          `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'} ready to read`}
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
