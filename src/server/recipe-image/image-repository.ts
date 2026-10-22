import 'server-only'
import { randomUUID } from 'node:crypto'
import prisma from '@/lib/prisma'
import type { Prisma } from '@prisma/client'

/** A photo kept in Vercel Blob, as much of it as deleting it needs. */
export type StoredPhoto = { id: number; url: string }

/** Where photos are counted: the database, or a transaction in it. */
export type Db = Prisma.TransactionClient

// Uploads take this lock in turn while they check the limits and add their
// row, so uploads sent at once can't all pass on the same counts. They're
// rare enough for one lock to do for everyone
const UPLOAD_LOCK = 7_405_311

// A photo's address from when its upload is let through until its file is
// stored. It's on no Blob host, so nothing tries to delete it as a file
const PENDING = 'pending:'

// Prisma finds an empty column only when given null, which this project
// doesn't write, so the queries that look for one are in SQL

/**
 * Adds a row for a photo about to be stored, unless `refuse` turns it away
 * on the counts so far. One upload at a time does this, so each counts the
 * rows of those before it. The row counts toward every limit from then on,
 * with `bytes` until the photo's real size is known.
 */
export function reserveImage<T>(
  userId: number,
  bytes: number,
  refuse: (db: Db) => Promise<T | undefined>,
): Promise<{ id: number } | { refused: T }> {
  return prisma.$transaction(async tx => {
    // $queryRaw can't read the lock function's empty result
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${UPLOAD_LOCK})`
    const refused = await refuse(tx)
    if (refused) return { refused }

    const { id } = await tx.recipeImage.create({
      data: { userId, url: `${PENDING}${randomUUID()}`, bytes },
      select: { id: true },
    })
    return { id }
  })
}

/** Gives a reserved photo its address and real size once it's stored. */
export async function recordStored(id: number, url: string, bytes: number) {
  await prisma.recipeImage.update({ where: { id }, data: { url, bytes } })
}

/** How many photos someone has uploaded since `since`, deleted ones too. */
export function countUploads(userId: number, since: Date, db: Db = prisma) {
  return db.recipeImage.count({
    where: { userId, createdAt: { gte: since } },
  })
}

/** How many photos everyone has uploaded since `since`, deleted ones too. */
export function countAllUploads(since: Date, db: Db = prisma) {
  return db.recipeImage.count({ where: { createdAt: { gte: since } } })
}

/** How many photos someone keeps, on recipes or waiting for one. */
export async function countKept(userId: number, db: Db = prisma) {
  const [{ kept }] = await db.$queryRaw<[{ kept: number }]>`
    SELECT count(*)::int AS kept FROM "RecipeImage"
    WHERE "userId" = ${userId} AND "deletedAt" IS NULL`
  return kept
}

/** How many bytes the photos everyone keeps come to. */
export async function sumKeptBytes(db: Db = prisma) {
  const [{ bytes }] = await db.$queryRaw<[{ bytes: bigint }]>`
    SELECT coalesce(sum("bytes"), 0)::bigint AS bytes FROM "RecipeImage"
    WHERE "deletedAt" IS NULL`
  return Number(bytes)
}

/** The photo at an address: whose it is, its recipe and if it's deleted. */
export async function findByUrl(url: string) {
  const image = await prisma.recipeImage.findUnique({
    where: { url },
    select: { id: true, userId: true, recipeId: true, deletedAt: true },
  })
  return image ?? undefined
}

/** The photo on a recipe, if it has one. */
export async function findOnRecipe(recipeId: number) {
  const image = await prisma.recipeImage.findUnique({
    where: { recipeId },
    select: { id: true, url: true },
  })
  return image ?? undefined
}

/** Photos on no recipe that were uploaded before `before`, not yet deleted. */
export function findUnused(before: Date) {
  // Prisma keeps times as UTC without a time zone, and SQL gets `before`
  // with one
  return prisma.$queryRaw<StoredPhoto[]>`
    SELECT "id", "url" FROM "RecipeImage"
    WHERE "recipeId" IS NULL AND "deletedAt" IS NULL
      AND "createdAt" < (${before} AT TIME ZONE 'UTC')
    ORDER BY "id"`
}

/**
 * Notes that a photo on no recipe is being deleted, before its file is, so
 * no recipe can be saved with it meanwhile. Gives whether it could: not when
 * a recipe was saved with it since it was chosen, or it's already deleted.
 */
export async function claimForDeleting(id: number) {
  const claimed = await prisma.$executeRaw`
    UPDATE "RecipeImage" SET "deletedAt" = (now() AT TIME ZONE 'UTC')
    WHERE "id" = ${id} AND "recipeId" IS NULL AND "deletedAt" IS NULL`
  return claimed > 0
}

/** Undoes claimForDeleting when the file couldn't be deleted. */
export async function unclaim(id: number) {
  await prisma.$executeRaw`
    UPDATE "RecipeImage" SET "deletedAt" = NULL WHERE "id" = ${id}`
}

/**
 * Notes that a photo's file is gone, or was never stored. Its row stays, to
 * count uploads.
 */
export async function markDeleted(id: number) {
  await prisma.recipeImage.update({
    where: { id },
    data: { deletedAt: new Date() },
  })
}
