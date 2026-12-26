import 'server-only'
import { AI_READS_PER_DAY, AI_READS_SITE_PER_DAY } from '@/constants'
import prisma from '@/lib/prisma'
import type { Db } from '../types'

// Reads take this lock in turn while they check the limits and add their
// row, so reads sent at once can't all pass on the same counts. They're
// rare enough for one lock to do for everyone
const AI_READ_LOCK = 7_520_663

const DAY_MS = 86_400_000

// How many times AI has read since `since`, for one person, or for everyone
// when there's no `userId`, as Prisma leaves out a filter that's undefined
function countAiReads(db: Db, since: Date, userId?: number) {
  return db.aiPageRead.count({ where: { userId, createdAt: { gte: since } } })
}

async function recordAiRead(db: Db, userId: number) {
  await db.aiPageRead.create({ data: { userId }, select: { id: true } })
}

/**
 * Starts AI reading a page, photos or a receipt for someone, if the limits
 * let it: 'limit' when they've had their reads for the day, 'paused' when
 * everyone together has, and otherwise 'ok', with the read counted. It's
 * counted before reading, so a read that finds nothing, or fails, counts
 * too, as the app may still be charged for it. A read turned away counts
 * for nothing.
 */
export function startAiRead(
  userId: number,
): Promise<'ok' | 'limit' | 'paused'> {
  return prisma.$transaction(async tx => {
    // $queryRaw can't read the lock function's empty result
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AI_READ_LOCK})`
    const since = new Date(Date.now() - DAY_MS)
    if ((await countAiReads(tx, since, userId)) >= AI_READS_PER_DAY) {
      return 'limit'
    }
    if ((await countAiReads(tx, since)) >= AI_READS_SITE_PER_DAY) {
      console.warn(
        `AI reading is paused for everyone: AI has read ${AI_READS_SITE_PER_DAY} times in the last day (AI_READS_SITE_PER_DAY)`,
      )
      return 'paused'
    }

    await recordAiRead(tx, userId)
    return 'ok'
  })
}

/**
 * Deletes the times AI read something that are over a day old, which no
 * limit counts any more. The daily clean-up runs it, so none is kept two
 * days. Gives how many.
 */
export async function deleteOldAiReads(now = new Date()) {
  const dayAgo = new Date(now.getTime() - DAY_MS)
  const { count } = await prisma.aiPageRead.deleteMany({
    where: { createdAt: { lt: dayAgo } },
  })
  return { deleted: count }
}
