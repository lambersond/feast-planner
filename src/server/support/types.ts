import type { SupportTier as StoredSupportTier } from '@prisma/client'

/** Why support couldn't be started, managed or recorded. */
export type SupportFailure = {
  error:
    | 'SUPPORT_UNAVAILABLE'
    | 'NO_ACCOUNT'
    | 'ALREADY_SUPPORTING'
    | 'NOT_SUPPORTING'
    | 'BAD_SIGNATURE'
  message: string
}

/** The person, as Stripe needs them, and how they support Feast Planner. */
export type SupporterRow = {
  email: string
  name: string | null
  stripeCustomerId: string | null
  supportTier: StoredSupportTier | null
}
