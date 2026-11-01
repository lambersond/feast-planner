import 'server-only'
import prisma from '@/lib/prisma'
import type { Db } from '../types'
import type { NewShare } from './types'
import type { Prisma } from '@prisma/client'

// Changes to someone's links take this lock, with their id, in turn, so two
// links made at once can't both pass as their only one, or under the limit
const SHARE_LOCK = 5_130_872

/**
 * Runs `change` in one transaction, after any other change to someone's
 * links through here, so it reads their links as that left them.
 */
export function changeSharesOf<T>(
  sharerId: number,
  change: (db: Db) => Promise<T>,
) {
  return prisma.$transaction(async tx => {
    // $queryRaw can't read the lock function's empty result
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SHARE_LOCK}::int, ${sharerId}::int)`
    return change(tx)
  })
}

/** The link someone made to a recipe that still works, if there is one. */
export async function findWorking(
  db: Db,
  sharerId: number,
  recipeId: number,
  now: Date,
) {
  const share = await db.recipeShare.findFirst({
    where: { recipeId, sharerId, expiresAt: { gt: now } },
    orderBy: { id: 'desc' },
    select: { id: true, seed: true, tokenHash: true, expiresAt: true },
  })
  return share ?? undefined
}

/** How many links someone made since `since`, stopped ones too. */
export function countMadeSince(db: Db, sharerId: number, since: Date) {
  return db.recipeShare.count({
    where: { sharerId, createdAt: { gte: since } },
  })
}

export async function createShare(db: Db, share: NewShare) {
  return db.recipeShare.create({
    data: { ...share, snapshot: share.snapshot as Prisma.InputJsonValue },
    select: { expiresAt: true },
  })
}

/**
 * Ends the links someone made to a recipe that still work, as of `now`.
 * The cleanup deletes them later.
 */
export async function endShares(
  sharerId: number,
  recipeId: number,
  now: Date,
  db: Db = prisma,
) {
  await db.recipeShare.updateMany({
    where: { recipeId, sharerId, expiresAt: { gt: now } },
    data: { expiresAt: now },
  })
}

/**
 * Ends the link a token's hash finds, as of `now`, when it still works and
 * `sharerId` made it, whatever became of its recipe since.
 */
export async function endShare(tokenHash: string, sharerId: number, now: Date) {
  await prisma.recipeShare.updateMany({
    where: { tokenHash, sharerId, expiresAt: { gt: now } },
    data: { expiresAt: now },
  })
}

/** The link a token's hash finds, while it works, with who made it. */
export async function findOpen(tokenHash: string, now: Date) {
  const share = await prisma.recipeShare.findFirst({
    where: { tokenHash, expiresAt: { gt: now } },
    select: {
      id: true,
      sharerId: true,
      snapshot: true,
      imageUrl: true,
      imported: true,
      sharer: { select: { name: true } },
    },
  })
  return share ?? undefined
}

/**
 * Deletes the links that ended by `now` and were made before `madeBefore`,
 * with what they kept. Gives how many.
 */
export async function deleteEnded(now: Date, madeBefore: Date) {
  const { count } = await prisma.recipeShare.deleteMany({
    where: { expiresAt: { lte: now }, createdAt: { lt: madeBefore } },
  })
  return count
}
