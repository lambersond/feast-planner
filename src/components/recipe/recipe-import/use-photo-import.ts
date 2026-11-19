import { type ChangeEvent, useState } from 'react'
import { tooBigToRead } from './utils'
import { PHOTO_LIMITS } from '@/constants'
import { failureMessage } from '@/utils/error-message'
import { PhotoError, shrinkPhoto } from '@/utils/shrink-photo'
import type { ImportedRecipe, Photo, PhotoImportProps } from './types'

let nextId = 1

/**
 * The photos picked to read a recipe from, made smaller as they're added,
 * and reading the recipe from them, with why it couldn't be.
 */
export function usePhotoImport({
  onImported,
  onReading,
}: Pick<PhotoImportProps, 'onImported' | 'onReading'>) {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [preparing, setPreparing] = useState(false)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState<string>()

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
    if (tooBigToRead(photos)) {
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
    } catch (error) {
      setError(
        failureMessage(
          error,
          'Feast Planner couldn’t be reached. Check your connection.',
        ),
      )
    } finally {
      setReading(false)
      onReading?.(false)
    }
  }

  return { photos, preparing, reading, error, add, remove, read }
}
