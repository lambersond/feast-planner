/** A photo kept in Vercel Blob, as much of it as deleting it needs. */
export type StoredPhoto = { id: number; url: string }

export type PhotoFailure = {
  error:
    'INVALID_PHOTO' | 'PHOTO_TOO_BIG' | 'PHOTO_LIMIT' | 'PHOTOS_UNAVAILABLE'
  message: string
}
