import 'server-only'
import prisma from '@/lib/prisma'
import type { RawIdeas } from './types'
import type { Prisma } from '@prisma/client'

/**
 * The answer kept under a key, as it was kept, if it was kept at `since` or
 * later. One row, by its unique key.
 */
export async function findIdeas(key: string, since: Date) {
  const row = await prisma.swapIdeas.findUnique({
    where: { key },
    select: { ideas: true, createdAt: true },
  })
  return row && row.createdAt >= since ? row.ideas : undefined
}

/**
 * Keeps an answer under its key, from now, in place of one kept before.
 * Two asks answered at once keep one row.
 */
export async function keepIdeas(key: string, ideas: RawIdeas) {
  // Prisma writes JSON with JSON.stringify, as the answer was parsed from
  const json = ideas as unknown as Prisma.InputJsonObject
  const createdAt = new Date()
  await prisma.swapIdeas.upsert({
    where: { key },
    create: { key, ideas: json, createdAt },
    update: { ideas: json, createdAt },
    select: { id: true },
  })
}

/** Deletes the answers kept before `before`. Gives how many. */
export async function deleteOldIdeas(before: Date) {
  const { count } = await prisma.swapIdeas.deleteMany({
    where: { createdAt: { lt: before } },
  })
  return count
}
