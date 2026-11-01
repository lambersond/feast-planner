import 'server-only'
import { copy, del, put } from '@vercel/blob'
import { dangerouslyDeleteBySrcImage } from '@vercel/functions'
import * as repository from './image-repository'
import { RECIPE_PHOTO_LIMITS as LIMITS } from '@/constants'
import type { Db } from '../types'
import type { PhotoFailure, StoredPhoto } from './types'

const DAY_MS = 86_400_000

// How old a photo on no recipe is before the daily cleanup deletes it. Under
// a day, as Hobby runs crons up to 59 minutes late: two days at the most
const UNUSED_MS = 23 * 3_600_000

// The cleanup starts no delete after this, well before Vercel stops it at
// 300 s. Stopped between noting a photo deleted and deleting its file, it
// would leave the file for good
const CLEANUP_MS = 200_000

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

// The public store's files are all at `<store id>.public.blob.vercel-storage.com`.
// Any other Blob address counts too, so none can show someone else's photo
const BLOB_HOST = '.blob.vercel-storage.com'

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
    // A host can end in dots and still be Blob's
    const host = new URL(url).hostname.replace(/\.+$/, '')
    return host.endsWith(BLOB_HOST)
  } catch {
    return false
  }
}

// Blob's SDK retries a failing request for many minutes. An abort stops it,
// but not AbortSignal.timeout's, which it retries like any other failure
function giveUpAfter(ms: number) {
  const controller = new AbortController()
  setTimeout(() => controller.abort(), ms).unref()
  return controller.signal
}

/** Why someone can't add a photo just now, if they can't. */
async function refusal(userId: number, db?: Db) {
  const now = Date.now()
  const dayAgo = new Date(now - DAY_MS)
  if ((await repository.countUploads(userId, dayAgo, db)) >= LIMITS.perDay) {
    return limitReached(
      `You can add up to ${LIMITS.perDay} photos a day. Try again tomorrow.`,
    )
  }
  if ((await repository.countKept(userId, db)) >= LIMITS.kept) {
    return limitReached(
      `You can keep up to ${LIMITS.kept} photos. Remove some from your recipes to add more.`,
    )
  }

  // Going over Blob's free allowances would turn it off for 30 days, so
  // uploads stop for everyone first
  const monthAgo = new Date(now - 30 * DAY_MS)
  if (
    (await repository.countAllUploads(monthAgo, db)) >= LIMITS.perMonth ||
    (await repository.sumKeptBytes(db)) >= LIMITS.keptBytes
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
 * phone. It's turned the right way up first, and kept to the size browsers
 * shrink it to on its longest side. The pixel cap turns away small files
 * that open into huge images.
 */
async function freshCopy(photo: Uint8Array) {
  // Loaded only here, so pages that show recipes don't load it
  const { default: sharp } = await import('sharp')
  try {
    return await sharp(photo, { limitInputPixels: 4096 * 4096 })
      .rotate()
      .resize({
        width: LIMITS.side,
        height: LIMITS.side,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 82 })
      .toBuffer()
  } catch {
    // sharp couldn't read it, so it isn't really a photo
  }
}

// Where a photo goes in the Blob store, under a name that says nothing
// about it, as everyone can open it
const PHOTO_PATH = 'recipe-photos/photo.jpg'
const AS_PHOTO = {
  access: 'public',
  addRandomSuffix: true,
  contentType: 'image/jpeg',
} as const

/** Puts a photo in the Blob store, and gives its address. */
async function store(photo: Buffer) {
  try {
    const { url } = await put(PHOTO_PATH, photo, {
      ...AS_PHOTO,
      abortSignal: giveUpAfter(15_000),
    })
    return url
  } catch (error) {
    console.error('Keeping a recipe photo in Vercel Blob failed', error)
  }
}

/** Copies a photo in the Blob store to a file of its own, and gives its address. */
async function storeCopy(url: string) {
  try {
    const copied = await copy(url, PHOTO_PATH, {
      ...AS_PHOTO,
      abortSignal: giveUpAfter(15_000),
    })
    return copied.url
  } catch (error) {
    // Its file may be gone, though its row isn't yet
    console.error('Copying a recipe photo in Vercel Blob failed', error)
  }
}

/**
 * Gives a reserved photo its address and size once its file is stored.
 * Without its address on the row, nothing would ever delete the file, so
 * the file is deleted when that fails, and the row left for the daily
 * cleanup.
 */
async function recordFile(id: number, url: string, bytes: number) {
  try {
    await repository.recordStored(id, url, bytes)
  } catch (error) {
    await del(url, { abortSignal: giveUpAfter(10_000) }).catch(deleteError =>
      console.error('Deleting a recipe photo failed', deleteError),
    )
    throw error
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

  // Checked once to turn it away quickly, then again as it's counted, one
  // upload at a time, so uploads sent at once can't all pass
  const refused = await refusal(userId)
  if (refused) return refused
  const reserved = await repository.reserveImage(userId, photo.length, db =>
    refusal(userId, db),
  )
  if ('refused' in reserved) return reserved.refused

  // Counted from here on, even when it's not a photo or Blob fails
  const fresh = await freshCopy(photo)
  if (!fresh) {
    await repository.markDeleted(reserved.id)
    return INVALID_PHOTO
  }

  const url = await store(fresh)
  if (!url) {
    await repository.markDeleted(reserved.id)
    return UNAVAILABLE
  }

  await recordFile(reserved.id, url, fresh.length)
  return { url }
}

// What a recipe shows when it has no photo
const NO_PHOTO = { imageUrl: '' } as const

/**
 * A photo for a copy of a recipe someone adds from a share link. Another
 * site's photo stays as it is. One kept in Feast Planner is copied to a
 * file of its own, so each photo has one recipe, which waits, on no
 * recipe, until the copy is saved with it. It counts as one of the
 * person's photos, as if they'd added it, so it's kept to the same limits.
 * The copy has no photo when its photo has been deleted, the limits are
 * reached or Blob fails: the recipe matters more than its photo.
 */
export async function copyPhoto(
  userId: number,
  imageUrl: string,
): Promise<{ imageUrl: string; imageId?: number }> {
  if (!isBlobUrl(imageUrl)) return { imageUrl }
  if (!blobConfigured()) return NO_PHOTO

  const image = await repository.findByUrl(imageUrl)
  if (!image || image.deletedAt) return NO_PHOTO

  // Counted one at a time with uploads, as addPhoto counts them
  const reserved = await repository.reserveImage(userId, image.bytes, db =>
    refusal(userId, db),
  )
  if ('refused' in reserved) return NO_PHOTO

  const url = await storeCopy(imageUrl)
  if (!url) {
    await repository.markDeleted(reserved.id)
    return NO_PHOTO
  }
  await recordFile(reserved.id, url, image.bytes)
  return { imageUrl: url, imageId: reserved.id }
}

/**
 * A photo as a share link shows it, as the recipe it was on may have
 * dropped it since: another site's as it is, and one kept in Feast Planner
 * only while it is.
 */
export async function stillThere(imageUrl: string) {
  if (!isBlobUrl(imageUrl)) return imageUrl
  const image = await repository.findByUrl(imageUrl)
  return image && !image.deletedAt ? imageUrl : ''
}

/**
 * What a recipe being saved can show as its picture. Links to other sites
 * stay as they are. A photo in Feast Planner's Blob store stays only when
 * it's not deleted and either already on this recipe, whoever in its
 * household added it, or the person's own, waiting for a recipe. So each
 * photo has one recipe, and deleting it never takes away another recipe's.
 * Any other Blob address is dropped, however it's written. `recipeId` is a
 * recipe the person may edit.
 */
export async function pictureFor(
  userId: number,
  imageUrl: string,
  recipeId?: number,
): Promise<{ imageUrl: string; imageId?: number }> {
  if (!isBlobUrl(imageUrl)) return { imageUrl }

  const image = await repository.findByUrl(imageUrl)
  if (!image || image.deletedAt) return { imageUrl: '' }

  const onThisRecipe = recipeId !== undefined && image.recipeId === recipeId
  const waitingForThem = image.userId === userId && !image.recipeId
  return onThisRecipe || waitingForThem
    ? { imageUrl, imageId: image.id }
    : { imageUrl: '' }
}

/** The photo on a recipe, if it has one. */
export function photoOn(recipeId: number) {
  return repository.findOnRecipe(recipeId)
}

/**
 * Deletes a photo on no recipe, and the copies Vercel's image optimizer made
 * of it. It's noted as deleted first, so a recipe saved meanwhile can't take
 * it, and one a recipe was saved with since it was chosen is left. Gives
 * whether it was deleted.
 */
async function deletePhoto(photo: StoredPhoto) {
  if (!(await repository.claimForDeleting(photo.id))) return false
  // An upload that never finished stored no file
  if (!isBlobUrl(photo.url)) return true

  try {
    await del(photo.url, { abortSignal: giveUpAfter(10_000) })
    await dangerouslyDeleteBySrcImage(photo.url)
  } catch (error) {
    await repository.unclaim(photo.id)
    throw error
  }
  return true
}

/**
 * Deletes photos no recipe shows any more. One that can't be deleted now is
 * only logged: it's already off its recipe, so the daily cleanup tries
 * again. Gives how many were deleted.
 */
export async function deletePhotos(photos: StoredPhoto[], stopAt = Infinity) {
  let deleted = 0
  for (const photo of photos) {
    // The rest wait, still on no recipe, for the next cleanup
    if (Date.now() >= stopAt) break
    try {
      if (await deletePhoto(photo)) deleted += 1
    } catch (error) {
      console.error('Deleting a recipe photo failed', error)
    }
  }
  return deleted
}

/**
 * Deletes the photos on no recipe that were uploaded 23 hours ago or more:
 * from forms never saved, uploads that never finished, deletes that failed,
 * and accounts that were deleted. Vercel runs it once a day.
 */
export async function deleteUnusedPhotos(now = new Date()) {
  const stopAt = Date.now() + CLEANUP_MS
  const before = new Date(now.getTime() - UNUSED_MS)
  const unused = await repository.findUnused(before)
  return { deleted: await deletePhotos(unused, stopAt) }
}
