import { z } from 'zod'
import { PHOTO_LIMITS } from '@/constants'

// How long base64 makes data of a size
const inBase64 = (bytes: number) => Math.ceil(bytes / 3) * 4

/** How long a photo's data can be in base64, one and all together. */
export const PHOTO_DATA_LIMITS = {
  photo: inBase64(PHOTO_LIMITS.bytes),
  total: inBase64(PHOTO_LIMITS.total),
} as const

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/

// How each kind of photo starts, in base64, so other files are turned away
const PHOTO_STARTS = {
  'image/jpeg': '/9j/',
  'image/png': 'iVBORw0KGgo',
  'image/webp': 'UklGR',
} as const

const NOT_A_PHOTO = 'Only JPEG, PNG and WebP photos can be read.'
const PHOTOS_TOO_BIG = 'Those photos are too big to read. Try fewer at a time.'

const photoSchema = z
  .object({
    type: z.enum(['image/jpeg', 'image/png', 'image/webp'], {
      error: NOT_A_PHOTO,
    }),
    data: z
      .string()
      .max(PHOTO_DATA_LIMITS.photo, 'That photo is too big to read.')
      .regex(BASE64, NOT_A_PHOTO),
  })
  .refine(photo => photo.data.startsWith(PHOTO_STARTS[photo.type]), NOT_A_PHOTO)

/**
 * A photo for AI to read, such as of a recipe or a receipt, as JPEG, PNG or
 * WebP in base64.
 */
export type PhotoData = z.infer<typeof photoSchema>

/**
 * Photos to read together, in order, such as a cookbook's pages or a long
 * receipt top to bottom: one to four, small enough to send at once.
 * `missing` says what to send when there are none, or what came isn't
 * photos at all, so recipes and receipts keep to the same rules.
 */
export function photosSchema(missing: string) {
  return z.object(
    {
      photos: z
        .array(photoSchema, { error: missing })
        .min(1, missing)
        .max(PHOTO_LIMITS.count, `Use up to ${PHOTO_LIMITS.count} photos.`)
        .refine(
          photos =>
            photos.reduce((total, photo) => total + photo.data.length, 0) <=
            PHOTO_DATA_LIMITS.total,
          PHOTOS_TOO_BIG,
        ),
    },
    { error: missing },
  )
}
