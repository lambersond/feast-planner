import 'server-only'
import { Prisma, type SupportTier as StoredSupportTier } from '@prisma/client'
import { TIER_CHANGE_MS, TIER_LOCK } from './constants'
import prisma from '@/lib/prisma'
import type { Db } from '../types'
import type { SupporterRow } from './types'

// Each change below is written in SQL, as Prisma moves the time someone
// last signed in on any change to their account

/** The person, as Stripe needs them, and how they support Feast Planner. */
export async function supporterFor(
  userId: number,
): Promise<SupporterRow | undefined> {
  const supporter = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      name: true,
      stripeCustomerId: true,
      supportTier: true,
    },
  })
  return supporter ?? undefined
}

/**
 * Keeps the person's new Stripe customer, unless they have one already, as
 * when they started from two tabs at once. Says whether it was kept.
 */
export async function keepCustomer(userId: number, customerId: string) {
  const kept = await prisma.$executeRaw`
    UPDATE "User" SET "stripeCustomerId" = ${customerId}
    WHERE "id" = ${userId} AND "stripeCustomerId" IS NULL`
  return kept === 1
}

/**
 * Runs `change` in one transaction, after any other change to the Stripe
 * customer's tier through here, so the tier it reads at Stripe is never
 * older than the last one written.
 */
export function changeTier<T>(
  customerId: string,
  change: (db: Db) => Promise<T>,
) {
  return prisma.$transaction(
    async tx => {
      // $queryRaw can't read the lock function's empty result
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${TIER_LOCK}::int, hashtext(${customerId}))`
      return change(tx)
    },
    { timeout: TIER_CHANGE_MS },
  )
}

/** Sets the tier of whoever Stripe's customer is, or empties it. */
export async function setTier(
  customerId: string,
  tier: StoredSupportTier | undefined,
  db: Db = prisma,
) {
  const stored = tier ? Prisma.sql`${tier}::"SupportTier"` : Prisma.sql`NULL`
  await db.$executeRaw`
    UPDATE "User" SET "supportTier" = ${stored}
    WHERE "stripeCustomerId" = ${customerId}`
}

/** Forgets a Stripe customer that was deleted, and its tier. */
export async function forgetCustomer(customerId: string) {
  await prisma.$executeRaw`
    UPDATE "User" SET "stripeCustomerId" = NULL, "supportTier" = NULL
    WHERE "stripeCustomerId" = ${customerId}`
}
