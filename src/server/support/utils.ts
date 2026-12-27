import {
  CHECKOUT_FLOWS,
  ONCE,
  PORTAL_RETURN_PATHS,
  STORED_TIERS,
  SUPPORTING_STATUSES,
  TIER_PRICE_KEYS,
  TIER_PRODUCTS,
} from './constants'
import {
  type PortalReturn,
  SUPPORT_TIERS,
  type SupportReturn,
  type SupportTier,
} from '@/constants/support'
import type { SupportChoice } from '@/schemas/support-schema'
import type { SupportTier as StoredSupportTier } from '@prisma/client'
import type Stripe from 'stripe'

// A price's product, which Stripe gives as its id unless asked for more
const productId = (product: Stripe.Price['product']) =>
  typeof product === 'string' ? product : product.id

const tierOfProduct = (product: string) =>
  SUPPORT_TIERS.find(tier => TIER_PRODUCTS[tier] === product)

/**
 * The tier a customer's subscriptions support Feast Planner at: the highest
 * of those still running, or none.
 */
export function tierOf(
  subscriptions: Stripe.Subscription[],
): SupportTier | undefined {
  const tiers = new Set(
    subscriptions
      .filter(subscription => SUPPORTING_STATUSES.has(subscription.status))
      .flatMap(subscription => subscription.items.data)
      .map(item => tierOfProduct(productId(item.price.product))),
  )
  return SUPPORT_TIERS.findLast(tier => tiers.has(tier))
}

/** A tier as the database names it. */
export const toStored = (tier: SupportTier | undefined) =>
  tier && STORED_TIERS[tier]

/** A tier from the database's name for it. */
export const fromStored = (stored: StoredSupportTier | null | undefined) =>
  SUPPORT_TIERS.find(tier => STORED_TIERS[tier] === stored)

/** The lookup key of the price for what the person chose. */
export const priceKeyFor = (choice: SupportChoice) =>
  choice.kind === 'tier'
    ? TIER_PRICE_KEYS[choice.tier][choice.interval]
    : ONCE.priceKey

/**
 * The support page on `origin`, the site someone started from, saying how
 * Stripe sent them back, when they paid.
 */
export const supportPage = (origin: string, from?: SupportReturn) =>
  from ? `${origin}/support?support=${from}` : `${origin}/support`

/**
 * The page on `origin` that Stripe's Customer Portal sends someone back
 * to: the one they opened it from.
 */
export const portalReturn = (origin: string, to: PortalReturn) =>
  `${origin}${PORTAL_RETURN_PATHS[to]}`

/**
 * The Checkout session for what the person chose, for their Stripe
 * customer, at a price. Stripe sends them back to the support page on
 * `origin`, saying whether they paid, and for what.
 */
export function checkoutFor(
  choice: SupportChoice,
  customer: string,
  price: string,
  origin: string,
): Stripe.Checkout.SessionCreateParams {
  /* eslint-disable camelcase -- Stripe's names for them */
  const session = {
    customer,
    line_items: [{ price, quantity: 1 }],
    cancel_url: supportPage(origin),
  }
  if (choice.kind === 'tier') {
    return {
      ...session,
      success_url: supportPage(origin, 'subscribed'),
      mode: 'subscription',
      integration_identifier: CHECKOUT_FLOWS.tier,
    }
  }
  return {
    ...session,
    success_url: supportPage(origin, 'paid'),
    mode: 'payment',
    // Its button says Pay, never Donate: Feast Planner isn't a charity
    submit_type: 'pay',
    integration_identifier: CHECKOUT_FLOWS.once,
  }
  /* eslint-enable camelcase */
}
