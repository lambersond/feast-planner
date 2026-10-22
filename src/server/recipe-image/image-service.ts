import 'server-only'
import { del, put } from '@vercel/blob'
import { dangerouslyDeleteBySrcImage } from '@vercel/functions'
import * as repository from './image-repository'
import { RECIPE_PHOTO_LIMITS as LIMITS } from '@/constants'

const DAY_MS = 86_400_000

export type PhotoFailure = {
  error:
    'INVALID_PHOTO' | 'PHOTO_TOO_BIG' | 'PHOTO_LIMIT' | 'PHOTOS_UNAVAILABLE'
  message: string
}

export const PHOTO_TOO_BIG: PhotoFailure = {
  error: 'PHOTO_TOO_BIG',
  message: 'That photo is too big. Try another.',
}

const INVALID_PHOTO: PhotoFailure = {
  error: 'INVALID_PHOTO',
  message: 'That photo couldn’t be read. Try another.',
}

const UNAVAILABLE: PhotoFailure = {
  error: 'PHOTOS_UNAVAILABLE',
  message: 'Photos can’t be added right now.',
}

const limitReached = (message: string): PhotoFailure => ({
  error: 'PHOTO_LIMIT',
  message,
})

// The public store's files are all at `<store id>.public.blob.vercel-storage.com`
const BLOB_HOST = '.public.blob.vercel-storage.com'

// How every JPEG starts. Nothing else reaches sharp, which would read SVG
// and other kinds of file too
const JPEG_START = Buffer.from('ffd8ff', 'hex')

/**
 * Whether a Vercel Blob store is connected: its id, which the SDK pairs
 * with the project's OIDC token, or its read-write token.
 */
function blobConfigured() {
  return Boolean(
    process.env.BLOB_STORE_ID?.trim() ||
    process.env.BLOB_READ_WRITE_TOKEN?.trim(),
  )
}

const isJpeg = (photo: Uint8Array) =>
  JPEG_START.equals(photo.subarray(0, JPEG_START.length))

function isBlobUrl(url: string) {
  try {
    return new URL(url).hostname.endsWith(BLOB_HOST)
  } catch {
    return false
  }
}

/** Why someone can't add a photo just now, if they can't. */
async function refusal(userId: number) {
  const now = Date.now()
  const dayAgo = new Date(now - DAY_MS)
  if ((await repository.countUploads(userId, dayAgo)) >= LIMITS.perDay) {
    return limitReached(
      `You can add up to ${LIMITS.perDay} photos a day. Try again tomorrow.`,
    )
  }
  if ((await repository.countKept(userId)) >= LIMITS.kept) {
    return limitReached(
      `You can keep up to ${LIMITS.kept} photos. Remove some from your recipes to add more.`,
    )
  }

  // Going over Blob's free allowances would turn it off for 30 days, so
  // uploads stop for everyone first
  const monthAgo = new Date(now - 30 * DAY_MS)
  if (
    (await repository.countAllUploads(monthAgo)) >= LIMITS.perMonth ||
    (await repository.sumKeptBytes()) >= LIMITS.keptBytes
  ) {
    console.warn(
      'Recipe photo uploads are paused: they are near Vercel Blob’s monthly allowances',
    )
    return UNAVAILABLE
  }
}

/**
 * A fresh copy of the photo, made from its pixels alone, so it leaves out
 * the details phones store with it: where and when it was taken, and the
 * phone. It's turned the right way up first, and kept to 1600 px on its
 * longest side, as browsers shrink it. The pixel cap turns away small files
 * that open into huge images.
 */
async function freshCopy(photo: Uint8Array) {
  // Loaded only here, so pages that show recipes don't load it
  const { default: sharp } = await import('sharp')
  try {
    return await sharp(photo, { limitInputPixels: 4096 * 4096 })
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 82 })
      .toBuffer()
  } catch {
    // sharp couldn't read it, so it isn't really a photo
  }
}

/** Puts a photo in the Blob store, under a name that says nothing about it. */
async function store(copy: Buffer) {
  try {
    const { url } = await put('recipe-photos/photo.jpg', copy, {
      access: 'public',
      addRandomSuffix: true,
      contentType: 'image/jpeg',
    })
    return url
  } catch (error) {
    console.error('Keeping a recipe photo in Vercel Blob failed', error)
  }
}

/**
 * Keeps a JPEG someone is adding to a recipe and gives its address. It
 * waits, on no recipe, until a recipe is saved with it.
 */
export async function addPhoto(
  userId: number,
  photo: Uint8Array,
): Promise<{ url: string } | PhotoFailure> {
  if (!blobConfigured()) return UNAVAILABLE
  if (photo.length > LIMITS.bytes) return PHOTO_TOO_BIG
  if (!isJpeg(photo)) return INVALID_PHOTO

  const refused = await refusal(userId)
  if (refused) return refused

  const copy = await freshCopy(photo)
  if (!copy) return INVALID_PHOTO

  const url = await store(copy)
  if (!url) return UNAVAILABLE

  try {
    await repository.createImage(userId, url, copy.length)
  } catch (error) {
    // Without its row, nothing would ever delete the file
    await del(url).catch(deleteError =>
      console.error('Deleting a recipe photo failed', deleteError),
    )
    throw error
  }
  return { url }
}

/**
 * What a recipe being saved can show as its picture. Links to other sites
 * stay as they are. A photo in Feast Picker's Blob store stays only when
 * it's the person's own, not deleted, and waiting or already on this
 * recipe, so each photo has one owner and one recipe, and deleting it never
 * takes away someone else's. Any other photo there is dropped.
 */
export async function pictureFor(
  userId: number,
  imageUrl: string,
  recipeId?: number,
): Promise<{ imageUrl: string; imageId?: number }> {
  if (!isBlobUrl(imageUrl)) return { imageUrl }

  const image = await repository.findByUrl(imageUrl)
  const usable =
    image?.userId === userId &&
    !image.deletedAt &&
    (!image.recipeId || image.recipeId === recipeId)
  return usable ? { imageUrl, imageId: image.id } : { imageUrl: '' }
}

/** The photo on a recipe, if it has one. */
export function photoOn(recipeId: number) {
  return repository.findOnRecipe(recipeId)
}

/**
 * Deletes photos no recipe shows any more, and the copies Vercel's image
 * optimizer made of them. One that can't be deleted now is only logged: it's
 * already off its recipe, so the daily cleanup tries again. Gives how many
 * were deleted.
 */
export async function deletePhotos(photos: repository.StoredPhoto[]) {
  let deleted = 0
  for (const photo of photos) {
    try {
      await del(photo.url)
      await dangerouslyDeleteBySrcImage(photo.url)
      await repository.markDeleted(photo.id)
      deleted += 1
    } catch (error) {
      console.error('Deleting a recipe photo failed', error)
    }
  }
  return deleted
}

/**
 * Deletes the photos on no recipe that were uploaded over a day ago: from
 * forms never saved, deletes that failed, and accounts that were deleted.
 * Vercel runs it once a day.
 */
export async function deleteUnusedPhotos(now = new Date()) {
  const unused = await repository.findUnused(new Date(now.getTime() - DAY_MS))
  return { deleted: await deletePhotos(unused) }
}
