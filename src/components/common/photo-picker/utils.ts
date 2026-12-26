import { PHOTO_DATA_LIMITS } from '@/schemas/photo-schema'
import type { ShrunkPhoto } from '@/utils/types'

export const photosPhrase = (count: number) =>
  count === 1 ? 'photo' : `${count} photos`

/** Such as "2 photos ready to read", for screen readers. */
export const photosReady = (count: number) =>
  `${count} ${count === 1 ? 'photo' : 'photos'} ready to read`

/** Whether photos are too big for the server to read together. */
export const tooBigToRead = (photos: ShrunkPhoto[]) =>
  photos.reduce((total, photo) => total + photo.data.length, 0) >
  PHOTO_DATA_LIMITS.total
