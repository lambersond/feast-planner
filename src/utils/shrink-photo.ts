import { PHOTO_DATA_LIMITS, type RecipePhoto } from '@/schemas/recipe-schema'

/**
 * The longest side AI reads a photo at. Phones take photos far bigger, which
 * would only take longer to send.
 */
export const PHOTO_SIDE = 1568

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
 * show. Throws a PhotoError when the browser can't open it, such as a HEIC
 * photo outside Safari.
 */
export async function shrinkPhoto(
  file: Blob,
): Promise<RecipePhoto & { preview: string }> {
  let image: ImageBitmap | HTMLImageElement
  try {
    image = await decode(file)
  } catch {
    throw new PhotoError(
      'That photo couldn’t be opened. Try a JPEG or PNG photo.',
    )
  }

  const { width, height } = fitWithin(image.width, image.height)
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
    if (data.length <= PHOTO_DATA_LIMITS.photo) {
      return { type: 'image/jpeg', data, preview }
    }
  }
  throw new PhotoError('That photo is too big to read.')
}
