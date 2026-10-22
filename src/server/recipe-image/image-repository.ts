import 'server-only'
import prisma from '@/lib/prisma'

/** A photo kept in Vercel Blob, as much of it as deleting it needs. */
export type StoredPhoto = { id: number; url: string }

// Prisma finds an empty column only when given null, which this project
// doesn't write, so the queries that look for one are in SQL

export async function createImage(userId: number, url: string, bytes: number) {
  await prisma.recipeImage.create({ data: { userId, url, bytes } })
}

/** How many photos someone has uploaded since `since`, deleted ones too. */
export function countUploads(userId: number, since: Date) {
  return prisma.recipeImage.count({
    where: { userId, createdAt: { gte: since } },
  })
}

/** How many photos everyone has uploaded since `since`, deleted ones too. */
export function countAllUploads(since: Date) {
  return prisma.recipeImage.count({ where: { createdAt: { gte: since } } })
}

/** How many photos someone keeps, on recipes or waiting for one. */
export async function countKept(userId: number) {
  const [{ kept }] = await prisma.$queryRaw<[{ kept: number }]>`
    SELECT count(*)::int AS kept FROM "RecipeImage"
    WHERE "userId" = ${userId} AND "deletedAt" IS NULL`
  return kept
}

/** How many bytes the photos everyone keeps come to. */
export async function sumKeptBytes() {
  const [{ bytes }] = await prisma.$queryRaw<[{ bytes: bigint }]>`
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

/** Notes that a photo's file is gone. Its row stays, to count uploads. */
export async function markDeleted(id: number) {
  await prisma.recipeImage.update({
    where: { id },
    data: { deletedAt: new Date() },
  })
}
