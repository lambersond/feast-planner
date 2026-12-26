import { PHOTO_LIMITS, RECIPE_PHOTO_LIMITS } from '@/constants'
import type { ShrunkPhoto } from './types'
import type { PhotoData } from '@/schemas/photo-schema'

/**
 * The longest side photos of recipes and receipts are sent to AI at. Older
 * models read no more than this. Newer ones read up to 2576 px, but four
 * photos that big might not fit in what one read can send, so it stays
 * unless real photos misread. Phones take photos far bigger, which would
 * only take longer to send.
 */
export const PHOTO_SIDE = 1568

/**
 * How a recipe's own photo is shrunk: big enough for the largest place it's
 * shown, a phone's full width at 3x, and small enough for Feast Planner to
 * keep.
 */
export const RECIPE_PHOTO = {
  longest: RECIPE_PHOTO_LIMITS.side,
  bytes: RECIPE_PHOTO_LIMITS.bytes,
} as const

// Each step down, until a photo fits
const QUALITIES = [0.82, 0.7, 0.55]

/** A photo's size once it fits within `longest` pixels on its longest side. */
export function fitWithin(width: number, height: number, longest = PHOTO_SIDE) {
  const scale = Math.min(1, longest / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/** Why a photo couldn't be got ready to send, to show as it is. */
export class PhotoError extends Error {}

type ShrinkOptions = {
  /** The most pixels its longest side may have. */
  longest?: number
  /** The most bytes it may take. */
  bytes?: number
}

// Counts base64's padding as bytes too, so a photo that fits really does
const bytesIn = (data: string) => (data.length / 4) * 3

// Photos turned on their side, as phones take them, come out the right way up
async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // Older Safari decodes it as an image instead
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      return image
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

/**
 * A photo made small enough to send, as JPEG in base64, with a preview to
 * show. By default it's the size AI reads; a recipe's own photo uses
 * RECIPE_PHOTO. Throws a PhotoError when the browser can't open it, such as
 * a HEIC photo outside Safari.
 */
export async function shrinkPhoto(
  file: Blob,
  { longest = PHOTO_SIDE, bytes = PHOTO_LIMITS.bytes }: ShrinkOptions = {},
): Promise<ShrunkPhoto> {
  let image: ImageBitmap | HTMLImageElement
  try {
    image = await decode(file)
  } catch {
    throw new PhotoError(
      'That photo couldn’t be opened. Try a JPEG or PNG photo.',
    )
  }

  const { width, height } = fitWithin(image.width, image.height, longest)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context)
    throw new PhotoError('Your browser couldn’t get that photo ready.')
  context.drawImage(image, 0, 0, width, height)
  if ('close' in image) image.close()

  for (const quality of QUALITIES) {
    const preview = canvas.toDataURL('image/jpeg', quality)
    const data = preview.slice(preview.indexOf(',') + 1)
    if (bytesIn(data) <= bytes) {
      return { type: 'image/jpeg', data, preview }
    }
  }
  throw new PhotoError('That photo is too big. Try another.')
}

/**
 * A shrunk photo's bytes, to send as they are rather than in base64, or to
 * shrink again to a smaller size.
 */
export function photoBytes({ type, data }: PhotoData) {
  const bytes = Uint8Array.from(atob(data), char => char.codePointAt(0) ?? 0)
  return new Blob([bytes], { type })
}
