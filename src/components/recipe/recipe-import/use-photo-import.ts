import { useState } from 'react'
import { importedFromServer } from '../utils/server-recipe'
import { postPhotos, usePhotoPicker } from '@/components/common'
import type { PhotoImportProps } from './types'
import type { ServerImportedRecipe } from '../utils/types'

/**
 * The photos picked to read a recipe from, made smaller as they're added,
 * and reading the recipe from them, with why it couldn't be.
 */
export function usePhotoImport({
  onImported,
  onReading,
}: Pick<PhotoImportProps, 'onImported' | 'onReading'>) {
  const { photos, preparing, error, setError, add, remove, sendable } =
    usePhotoPicker()
  const [reading, setReading] = useState(false)

  const read = async () => {
    if (!sendable()) return

    setError(undefined)
    setReading(true)
    onReading?.(true)
    try {
      const posted = await postPhotos(
        '/api/recipe/import/photo',
        photos,
        'That photo couldn’t be read. Try again.',
      )
      if (posted.ok) {
        onImported(
          importedFromServer(posted.body as ServerImportedRecipe),
          photos.map(({ type, data, preview }) => ({ type, data, preview })),
        )
        return
      }
      setError(posted.message)
    } finally {
      setReading(false)
      onReading?.(false)
    }
  }

  return { photos, preparing, reading, error, add, remove, read }
}
