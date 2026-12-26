import 'server-only'
import Stripe from 'stripe'

// How long Stripe has to answer before a request is given up on. Its own
// default is 80 seconds, longer than anyone waits for a button
const TIMEOUT_MS = 20_000

let client: Stripe | undefined

const secretKey = () => process.env.STRIPE_SECRET_KEY?.trim() || undefined

/** The secret Stripe signs the events it sends with, if it's set. */
export const webhookSecret = () =>
  process.env.STRIPE_WEBHOOK_SECRET?.trim() || undefined

/**
 * Whether support is set up: Stripe's secret key, and its webhook's
 * secret, without which a new tier would never be recorded. Until both are
 * set, support isn't offered anywhere.
 */
export const supportConfigured = () =>
  secretKey() !== undefined && webhookSecret() !== undefined

/**
 * Stripe, with Feast Planner's secret key, or nothing until support is set
 * up. Made on first use, as Stripe refuses to be made without a key.
 */
export function stripeClient(): Stripe | undefined {
  const key = secretKey()
  if (!key || !supportConfigured()) return
  client ??= new Stripe(key, { timeout: TIMEOUT_MS })
  return client
}

/** Whether Stripe answered that what was asked for isn't there. */
export const isMissing = (error: unknown) =>
  error instanceof Stripe.errors.StripeError &&
  error.code === 'resource_missing'
