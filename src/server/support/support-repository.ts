import 'server-only'
import { Prisma, type SupportTier as StoredSupportTier } from '@prisma/client'
import prisma from '@/lib/prisma'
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

/** Sets the tier of whoever Stripe's customer is, or empties it. */
export async function setTier(
  customerId: string,
  tier: StoredSupportTier | undefined,
) {
  const stored = tier ? Prisma.sql`${tier}::"SupportTier"` : Prisma.sql`NULL`
  await prisma.$executeRaw`
    UPDATE "User" SET "supportTier" = ${stored}
    WHERE "stripeCustomerId" = ${customerId}`
}

/** Forgets a Stripe customer that was deleted, and its tier. */
export async function forgetCustomer(customerId: string) {
  await prisma.$executeRaw`
    UPDATE "User" SET "stripeCustomerId" = NULL, "supportTier" = NULL
    WHERE "stripeCustomerId" = ${customerId}`
}
