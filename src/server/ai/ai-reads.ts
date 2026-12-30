import 'server-only'
import {
  AI_READS_PER_DAY,
  AI_READS_SITE_PER_DAY,
  SWAP_IDEA_LIMITS,
} from '@/constants'
import prisma from '@/lib/prisma'
import type { Db } from '../types'
import type { AiUse } from '@prisma/client'

// Every ask of AI, of any kind, takes this lock in turn while it checks its
// limits and adds its row, so asks sent at once can't all pass on the same
// counts. They're rare enough for one lock to do for everyone
const AI_READ_LOCK = 7_520_663

const DAY_MS = 86_400_000

// Each kind's limits a day, for one person and for everyone, and the warning
// when everyone's is reached, which names the constant that sets it
const LIMITS: Record<
  AiUse,
  { perDay: number; sitePerDay: number; paused: string }
> = {
  READ: {
    perDay: AI_READS_PER_DAY,
    sitePerDay: AI_READS_SITE_PER_DAY,
    paused: `AI reading is paused for everyone: AI has read ${AI_READS_SITE_PER_DAY} times in the last day (AI_READS_SITE_PER_DAY)`,
  },
  SWAP_IDEAS: {
    perDay: SWAP_IDEA_LIMITS.perDay,
    sitePerDay: SWAP_IDEA_LIMITS.sitePerDay,
    paused: `Swap ideas are paused for everyone: AI has given swap ideas ${SWAP_IDEA_LIMITS.sitePerDay} times in the last day (SWAP_IDEA_LIMITS.sitePerDay)`,
  },
}

// How many times AI has done one kind of thing since `since`, for one
// person, or for everyone when there's no `userId`, as Prisma leaves out a
// filter that's undefined
function countAiReads(db: Db, since: Date, kind: AiUse, userId?: number) {
  return db.aiPageRead.count({
    where: { userId, kind, createdAt: { gte: since } },
  })
}

async function recordAiRead(db: Db, userId: number, kind: AiUse) {
  await db.aiPageRead.create({ data: { userId, kind }, select: { id: true } })
}

/**
 * Starts AI doing one kind of thing for someone, if that kind's limits let
 * it: reading a page, photos or a receipt ('READ', the default), or giving
 * swap ideas ('SWAP_IDEAS'). Gives 'limit' when they've had that kind's
 * asks for the day, 'paused' when everyone together has, and otherwise
 * 'ok', with the ask counted. Each kind counts only its own asks. It's
 * counted before asking, so an ask that finds nothing, or fails, counts
 * too, as the app may still be charged for it. An ask turned away counts
 * for nothing.
 */
export function startAiRead(
  userId: number,
  kind: AiUse = 'READ',
): Promise<'ok' | 'limit' | 'paused'> {
  const limits = LIMITS[kind]
  return prisma.$transaction(async tx => {
    // $queryRaw can't read the lock function's empty result
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AI_READ_LOCK})`
    const since = new Date(Date.now() - DAY_MS)
    if ((await countAiReads(tx, since, kind, userId)) >= limits.perDay) {
      return 'limit'
    }
    if ((await countAiReads(tx, since, kind)) >= limits.sitePerDay) {
      console.warn(limits.paused)
      return 'paused'
    }

    await recordAiRead(tx, userId, kind)
    return 'ok'
  })
}

/**
 * Deletes the times AI did something, of every kind, that are over a day
 * old, which no limit counts any more. The daily clean-up runs it, so none
 * is kept two days. Gives how many.
 */
export async function deleteOldAiReads(now = new Date()) {
  const dayAgo = new Date(now.getTime() - DAY_MS)
  const { count } = await prisma.aiPageRead.deleteMany({
    where: { createdAt: { lt: dayAgo } },
  })
  return { deleted: count }
}
