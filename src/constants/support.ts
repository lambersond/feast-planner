/**
 * The ways to support Feast Planner, shared by the support page, the
 * account page and the server. Nothing in Feast Planner is locked behind
 * them. Amounts are whole US dollars. scripts/stripe-catalog.mjs makes the
 * same prices at Stripe, and its test keeps the two the same.
 */

/** The tiers someone can support Feast Planner at, cheapest first. */
export const SUPPORT_TIERS = ['tasty', 'delicious', 'chefs-kiss'] as const

export type SupportTier = (typeof SUPPORT_TIERS)[number]

/** How often a tier is paid: each month or each year, in Stripe's words. */
export const SUPPORT_INTERVALS = ['month', 'year'] as const

export type SupportInterval = (typeof SUPPORT_INTERVALS)[number]

/** Each tier's name and its price each month and each year. */
export const SUPPORT_PRICES: Record<
  SupportTier,
  { name: string } & Record<SupportInterval, number>
> = {
  tasty: { name: 'Tasty', month: 3, year: 30 },
  delicious: { name: 'Delicious', month: 5, year: 50 },
  'chefs-kiss': { name: 'Chef’s kiss', month: 8, year: 80 },
}

/**
 * How Stripe Checkout sends someone back to the support page, in its
 * address as `?support=`: having subscribed to a tier, or having paid once.
 * Going back without paying comes back to it with neither.
 */
export const SUPPORT_RETURNS = ['subscribed', 'paid'] as const

export type SupportReturn = (typeof SUPPORT_RETURNS)[number]

/**
 * Which page Stripe's Customer Portal sends someone back to: the one they
 * opened it from.
 */
export const PORTAL_RETURNS = ['account', 'support'] as const

export type PortalReturn = (typeof PORTAL_RETURNS)[number]

/**
 * A one-time payment of any amount: the least it can be, the amount it
 * starts at, and the most. Under $3, most of it would go to card fees.
 */
export const PAY_WHAT_YOU_WANT = { minimum: 3, preset: 10, maximum: 500 }
