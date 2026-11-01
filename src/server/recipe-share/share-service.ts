import 'server-only'
import { after } from 'next/server'
import * as repository from './share-repository'
import { hashOf, newSeed, tokenFor } from './share-token'
import { recipeOf, snapshotOf } from './snapshot'
import { SHARE_LIMITS as LIMITS } from '@/constants'
import { shareTokenSchema } from '@/schemas/share-schema'
import { recipeService } from '@/server/recipe'
import * as recipeRepository from '@/server/recipe/recipe-repository'
import { recipeImageService } from '@/server/recipe-image'
import type { Db } from '../types'
import type { ShareFailure } from './types'
import type {
  RecipeDetail,
  ShareLink,
  ShareView,
  ShareViewer,
} from '@/schemas/types'

const DAY_MS = 86_400_000

const NOT_FOUND: ShareFailure = {
  error: 'NOT_FOUND',
  message: "That recipe doesn't exist or isn't yours.",
}

// For a recipe the person can see, as their household's, but didn't make
const NOT_ALLOWED: ShareFailure = {
  error: 'NOT_ALLOWED',
  message: 'Only whoever made this recipe can share a copy of it.',
}

const LIMIT_REACHED: ShareFailure = {
  error: 'SHARE_LIMIT',
  message: `You can make up to ${LIMITS.perDay} share links a day. Try again tomorrow.`,
}

/**
 * For a link that ended, was stopped or never was, all alike, so nobody can
 * tell which links were made.
 */
export const SHARE_GONE: ShareFailure = {
  error: 'SHARE_GONE',
  message: 'This link has expired or was turned off.',
}

const OWN_SHARE: ShareFailure = {
  error: 'OWN_SHARE',
  message: 'You shared this link, so the recipe is in your recipes already.',
}

const GONE: ShareView = { status: 'gone' }

/** A link that works, as found by its token, with the recipe it kept. */
type OpenShare = NonNullable<Awaited<ReturnType<typeof findOpen>>>

/**
 * Who shared a link, as its page and its copies say: their first name, or
 * "someone" when they have none, as the people they share with needn't
 * know them.
 */
const sharerName = (sharer: { name: string | null }) =>
  sharer.name?.trim().split(/\s+/, 1)[0] || 'someone'

/**
 * Whether someone may share a copy of a recipe they can see: its maker,
 * private or public, or someone who saved it while it's public. Not anyone
 * else in its maker's household, as its maker shares it.
 */
async function mayShare(userId: number, recipe: RecipeDetail) {
  if (recipe.editAs === 'maker') return true
  if (!recipe.public) return false
  const savers = await recipeRepository.findSaversOf(recipe.id, [userId])
  return savers.includes(userId)
}

/**
 * A link's token, made again from its seed, while it still is the link's
 * token. Not once the server's secret has changed.
 */
function tokenOf(share: { seed: string; tokenHash: string }) {
  const token = tokenFor(share.seed)
  return hashOf(token) === share.tokenHash ? token : undefined
}

/**
 * The link someone has to a recipe, through `db`, in turn with their other
 * changes to links: the one that works, or else a new one keeping the
 * recipe as it is now, unless they've made as many today as anyone may.
 */
async function linkTo(db: Db, userId: number, recipe: RecipeDetail, now: Date) {
  const working = await repository.findWorking(db, userId, recipe.id, now)
  const token = working && tokenOf(working)
  if (working && token) return { token, expiresAt: working.expiresAt }
  // One that can't be shown again ends, so there's still one that works
  if (working) await repository.endShares(userId, recipe.id, now, db)

  const dayAgo = new Date(now.getTime() - DAY_MS)
  const made = await repository.countMadeSince(db, userId, dayAgo)
  if (made >= LIMITS.perDay) return

  const seed = newSeed()
  const fresh = tokenFor(seed)
  const { expiresAt } = await repository.createShare(db, {
    tokenHash: hashOf(fresh),
    seed,
    recipeId: recipe.id,
    sharerId: userId,
    snapshot: snapshotOf(recipe),
    imageUrl: recipe.imageUrl,
    imported: Boolean(recipe.imported),
    expiresAt: new Date(now.getTime() + LIMITS.days * DAY_MS),
  })
  return { token: fresh, expiresAt }
}

/**
 * The link that gives a copy of a recipe, for someone who may share it:
 * their link to it that still works, as it was made, or else a new one.
 * Each person has one that works per recipe.
 */
export async function shareRecipe(
  userId: number,
  recipeId: number,
  now = new Date(),
): Promise<ShareLink | ShareFailure> {
  const recipe = await recipeService.getRecipe(recipeId, userId)
  if (!recipe) return NOT_FOUND
  if (!(await mayShare(userId, recipe))) return NOT_ALLOWED

  const link = await repository.changeSharesOf(userId, db =>
    linkTo(db, userId, recipe, now),
  )
  if (!link) return LIMIT_REACHED
  return {
    path: `/share/${link.token}`,
    expiresAt: link.expiresAt.toISOString(),
  }
}

/**
 * Stops someone's link to a recipe working, straight away. Nothing changes
 * when they have none.
 */
export function stopSharing(
  userId: number,
  recipeId: number,
  now = new Date(),
) {
  return repository.endShares(userId, recipeId, now)
}

/**
 * Stops a link working, straight away, from its page, when the person made
 * it: even once they can't share its recipe any more, as when it was made
 * private, or is gone. Nothing changes for anyone else.
 */
export async function stopLink(
  userId: number,
  token: string,
  now = new Date(),
) {
  // Anything else isn't a token Feast Planner made, so isn't looked up
  if (!shareTokenSchema.safeParse(token).success) return
  await repository.endShare(hashOf(token), userId, now)
}

/** The link a token is for, while it works, with the recipe it kept. */
async function findOpen(token: string, now: Date) {
  // Anything else isn't a token Feast Planner made, so isn't looked up
  if (!shareTokenSchema.safeParse(token).success) return
  const share = await repository.findOpen(hashOf(token), now)
  const snapshot = share && recipeOf(share.snapshot)
  return share && snapshot && { ...share, snapshot }
}

/** What someone who opens a link can do with it. */
async function viewerOf(
  share: OpenShare,
  viewerId?: number,
): Promise<ShareViewer> {
  if (viewerId === undefined) return { is: 'signed-out' }
  if (viewerId === share.sharerId) return { is: 'sharer' }
  const copy = await recipeRepository.findCopyFrom(viewerId, share.id)
  return copy ? { is: 'added', copyId: copy.id } : { is: 'new' }
}

/**
 * What a link's page shows anyone who has the link: the recipe as it was
 * when the link was made, by whom, and what they can do with it. Its photo
 * shows only while it's kept.
 */
export async function openShare(
  token: string,
  viewerId?: number,
  now = new Date(),
): Promise<ShareView> {
  const share = await findOpen(token, now)
  if (!share) return GONE

  const [imageUrl, viewer] = await Promise.all([
    recipeImageService.stillThere(share.imageUrl),
    viewerOf(share, viewerId),
  ])
  return {
    status: 'open',
    recipe: { ...share.snapshot, imageUrl, sharedBy: sharerName(share.sharer) },
    viewer,
  }
}

/** Deletes a photo copied for a copy that wasn't saved, once answered. */
function dropPhoto({
  imageUrl,
  imageId,
}: {
  imageUrl: string
  imageId?: number
}) {
  if (imageId === undefined) return
  after(() => recipeImageService.deletePhotos([{ id: imageId, url: imageUrl }]))
}

/**
 * Saves the copy someone adds from a link, with the photo copied for it,
 * which is deleted when the save fails. Undefined when they've added a copy
 * from it meanwhile.
 */
async function saveCopy(
  userId: number,
  share: OpenShare,
  photo: { imageUrl: string; imageId?: number },
) {
  try {
    return await recipeRepository.createCopy(
      userId,
      {
        ...share.snapshot,
        imageUrl: photo.imageUrl,
        public: false,
        imported: share.imported,
      },
      photo.imageId,
      { shareId: share.id, sharedBy: sharerName(share.sharer) },
    )
  } catch (error) {
    dropPhoto(photo)
    throw error
  }
}

/**
 * Adds a copy of the recipe a link gives to someone's recipes, as a new
 * recipe of their own: as it was when the link was made, private, marked
 * shared by whoever made the link, and imported when the recipe was. Its
 * photo is copied for it. Adding from a link again gives the copy added
 * before. Gives the copy's id, and whether it's new.
 */
export async function addCopy(
  userId: number,
  token: string,
  now = new Date(),
): Promise<{ id: number; added: boolean } | ShareFailure> {
  const share = await findOpen(token, now)
  if (!share) return SHARE_GONE
  if (share.sharerId === userId) return OWN_SHARE
  const earlier = await recipeRepository.findCopyFrom(userId, share.id)
  if (earlier) return { id: earlier.id, added: false }

  const photo = await recipeImageService.copyPhoto(userId, share.imageUrl)
  const copy = await saveCopy(userId, share, photo)
  if (copy) return { id: copy.id, added: true }

  // Added at once from somewhere else: that copy's theirs, so this photo goes
  dropPhoto(photo)
  const first = await recipeRepository.findCopyFrom(userId, share.id)
  return first ? { id: first.id, added: false } : SHARE_GONE
}

/**
 * Deletes the links that have ended, with the recipes they kept, once
 * they're a day old: until then they count toward the daily limit, however
 * soon they were stopped. Vercel runs it once a day.
 */
export async function deleteEndedShares(now = new Date()) {
  const dayAgo = new Date(now.getTime() - DAY_MS)
  return { deleted: await repository.deleteEnded(now, dayAgo) }
}
