import 'server-only'
import Stripe from 'stripe'

// How long Stripe has to answer before a request is given up on. Its own
// default is 80 seconds, longer than anyone waits for a button
const TIMEOUT_MS = 20_000

let client: Stripe | undefined

/**
 * Stripe, with Feast Planner's secret key, or nothing when the key isn't
 * set, which turns support off. Made on first use, as Stripe refuses to be
 * made without a key.
 */
export function stripeClient(): Stripe | undefined {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  if (!key) return
  client ??= new Stripe(key, { timeout: TIMEOUT_MS })
  return client
}

/** The secret Stripe signs the events it sends with, if it's set. */
export const webhookSecret = () =>
  process.env.STRIPE_WEBHOOK_SECRET?.trim() || undefined

/** Whether Stripe answered that what was asked for isn't there. */
export const isMissing = (error: unknown) =>
  error instanceof Stripe.errors.StripeError &&
  error.code === 'resource_missing'
