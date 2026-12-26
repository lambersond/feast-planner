import { type ChangeEvent, useState } from 'react'
import { tooBigToRead } from './utils'
import { PHOTO_LIMITS } from '@/constants'
import { PhotoError, shrinkPhoto } from '@/utils/shrink-photo'
import type { Photo } from './types'

let nextId = 1

/**
 * The photos picked to read, made smaller as they're added, with why one
 * couldn't be added or why they can't be sent. Each reader shows `error`,
 * and sets it with what its own read answers.
 */
export function usePhotoPicker() {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [preparing, setPreparing] = useState(false)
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

  /**
   * Whether the photos can be sent to be read: not when they're too big
   * together, which it says.
   */
  const sendable = () => {
    if (!tooBigToRead(photos)) return true
    setError('Those photos are too big to read together. Try fewer.')
    return false
  }

  return { photos, preparing, error, setError, add, remove, sendable }
}
