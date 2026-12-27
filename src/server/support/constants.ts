import type {
  PortalReturn,
  SupportInterval,
  SupportTier,
} from '@/constants/support'
import type { SupportTier as StoredSupportTier } from '@prisma/client'

/**
 * Stripe's product for each tier. scripts/stripe-catalog.mjs gives them
 * these ids, so they're the same in the sandbox and in production. A
 * subscription's tier is read from its product, which never changes, unlike
 * a price.
 */
export const TIER_PRODUCTS: Record<SupportTier, string> = {
  tasty: 'support_tasty',
  delicious: 'support_delicious',
  'chefs-kiss': 'support_chefs_kiss',
}

/** The lookup key of each tier's price, each month and each year. */
export const TIER_PRICE_KEYS: Record<
  SupportTier,
  Record<SupportInterval, string>
> = {
  tasty: { month: 'tasty_monthly', year: 'tasty_yearly' },
  delicious: { month: 'delicious_monthly', year: 'delicious_yearly' },
  'chefs-kiss': { month: 'chefs_kiss_monthly', year: 'chefs_kiss_yearly' },
}

/** The one-time payment's product, and the key of its price. */
export const ONCE = { product: 'support_once', priceKey: 'support_once' }

/** How the database names each tier. */
export const STORED_TIERS: Record<SupportTier, StoredSupportTier> = {
  tasty: 'TASTY',
  delicious: 'DELICIOUS',
  'chefs-kiss': 'CHEFS_KISS',
}

/**
 * The states of a subscription that still count as supporting. While it's
 * past due, Stripe is still trying the card, so the tier stays until it
 * gives up.
 */
export const SUPPORTING_STATUSES: ReadonlySet<string> = new Set([
  'active',
  'trialing',
  'past_due',
])

/**
 * The labels Stripe's Dashboard groups each way into Checkout by, so their
 * sessions can be compared there. The letters at the end only keep them
 * apart from any other site's.
 */
export const CHECKOUT_FLOWS = {
  tier: 'feast-support-tier-slkpuvbj',
  once: 'feast-support-once-rjpyerkd',
}

/**
 * The lock a change to a tier takes, with the Stripe customer's id, so
 * changes to one customer's tier go in turn.
 */
export const TIER_LOCK = 7_520_663

/**
 * How long a change to a tier can take, as it waits on Stripe: Stripe's
 * own 20 seconds, and the database's turn.
 */
export const TIER_CHANGE_MS = 30_000

/**
 * The metadata that marks the Customer Portal settings
 * scripts/stripe-catalog.mjs made, so the portal opens with them.
 */
export const PORTAL_MARK = { key: 'feastPlanner', value: 'support' }

/**
 * Where on the site Stripe's Customer Portal sends someone back to, by the
 * page they opened it from. The account page opens its support drawer from
 * `?open=support`.
 */
export const PORTAL_RETURN_PATHS: Record<PortalReturn, string> = {
  account: '/account?open=support',
  support: '/support',
}
