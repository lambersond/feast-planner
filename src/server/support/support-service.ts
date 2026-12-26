import 'server-only'
import { PORTAL_MARK } from './constants'
import { stripeClient } from './stripe-client'
import * as repository from './support-repository'
import { checkoutFor, fromStored, priceKeyFor, tierOf } from './utils'
import type { SupporterRow, SupportFailure } from './types'
import type { SupportChoice } from '@/schemas/support-schema'
import type { StripePage, SupportState } from '@/schemas/types'
import type Stripe from 'stripe'

const UNAVAILABLE: SupportFailure = {
  error: 'SUPPORT_UNAVAILABLE',
  message: 'Support isn’t available right now. Try again later.',
}

const NO_ACCOUNT: SupportFailure = {
  error: 'NO_ACCOUNT',
  message: 'Your account couldn’t be found. Sign in again, then try again.',
}

const ALREADY_SUPPORTING: SupportFailure = {
  error: 'ALREADY_SUPPORTING',
  message:
    'You already support Feast Planner. To change your tier, choose Manage your support.',
}

const NOT_SUPPORTING: SupportFailure = {
  error: 'NOT_SUPPORTING',
  message: 'There’s nothing to manage until you support Feast Planner.',
}

/**
 * Whether, and at what tier, the person supports Feast Planner, as Stripe
 * last said.
 */
export async function supportState(userId: number): Promise<SupportState> {
  const supporter = await repository.supporterFor(userId)
  const available = stripeClient() !== undefined
  return {
    available,
    tier: fromStored(supporter?.supportTier),
    canManage: available && Boolean(supporter?.stripeCustomerId),
  }
}

/**
 * Starts paying for what the person chose: Stripe's Checkout page for it,
 * which sends them back to `origin` after. Someone who supports Feast
 * Planner at a tier already changes it in the portal instead, and starting
 * a tier ends their other unpaid Checkout for one, as in another tab, so
 * they're never charged for two.
 */
export async function startCheckout(
  userId: number,
  choice: SupportChoice,
  origin: string,
): Promise<StripePage | SupportFailure> {
  const stripe = stripeClient()
  if (!stripe) return UNAVAILABLE
  const supporter = await repository.supporterFor(userId)
  if (!supporter) return NO_ACCOUNT

  const customer =
    supporter.stripeCustomerId ?? (await newCustomer(stripe, userId, supporter))
  if (choice.kind === 'tier') {
    if (await supports(stripe, customer)) return ALREADY_SUPPORTING
    await endOpenTierCheckouts(stripe, customer)
  }
  const price = await priceFor(stripe, priceKeyFor(choice))
  if (!price) return UNAVAILABLE

  const session = await stripe.checkout.sessions.create(
    checkoutFor(choice, customer, price, origin),
  )
  return session.url ? { url: session.url } : UNAVAILABLE
}

/**
 * Stripe's Customer Portal for the person, where they change or cancel
 * their tier, change their card and see their invoices. It sends them back
 * to `origin` after.
 */
export async function openPortal(
  userId: number,
  origin: string,
): Promise<StripePage | SupportFailure> {
  const stripe = stripeClient()
  if (!stripe) return UNAVAILABLE
  const supporter = await repository.supporterFor(userId)
  const customer = supporter?.stripeCustomerId
  if (!customer) return NOT_SUPPORTING

  const session = await stripe.billingPortal.sessions.create({
    customer,
    // eslint-disable-next-line camelcase -- Stripe's name for it
    return_url: `${origin}/account`,
    configuration: await portalSettings(stripe),
  })
  return { url: session.url }
}

// A Stripe customer for the person, kept with their account
async function newCustomer(
  stripe: Stripe,
  userId: number,
  { email, name }: SupporterRow,
) {
  const { id } = await stripe.customers.create({
    email,
    name: name || undefined,
  })
  if (await repository.keepCustomer(userId, id)) return id

  // Another tab made theirs first, which is kept, so this one goes
  await stripe.customers.del(id)
  const supporter = await repository.supporterFor(userId)
  const kept = supporter?.stripeCustomerId
  if (!kept) throw new Error('No Stripe customer was kept for the account')
  return kept
}

// Whether the customer supports Feast Planner at a tier now, as Stripe says.
// It's asked, not the account, as the account hears of a new tier a moment
// after Checkout
async function supports(stripe: Stripe, customer: string) {
  const { data } = await stripe.subscriptions.list({ customer, limit: 100 })
  return tierOf(data) !== undefined
}

// Ends the customer's unpaid Checkout pages for a tier, so only the newest
// can be paid
async function endOpenTierCheckouts(stripe: Stripe, customer: string) {
  const { data } = await stripe.checkout.sessions.list({
    customer,
    status: 'open',
    limit: 100,
  })
  await Promise.all(
    data
      .filter(session => session.mode === 'subscription')
      .map(session => stripe.checkout.sessions.expire(session.id)),
  )
}

// The active price with the lookup key, which scripts/stripe-catalog.mjs
// made. Without it, support can't be paid for yet
async function priceFor(stripe: Stripe, lookupKey: string) {
  const { data } = await stripe.prices.list({
    // eslint-disable-next-line camelcase -- Stripe's name for it
    lookup_keys: [lookupKey],
    active: true,
    limit: 1,
  })
  if (data.length === 0) {
    console.warn(`Stripe has no active price "${lookupKey}" yet`)
  }
  return data[0]?.id
}

// The Customer Portal settings scripts/stripe-catalog.mjs made, if they're
// there. Without them, Stripe uses the Dashboard's
async function portalSettings(stripe: Stripe) {
  const { data } = await stripe.billingPortal.configurations.list({
    active: true,
    limit: 100,
  })
  return data.find(
    settings => settings.metadata?.[PORTAL_MARK.key] === PORTAL_MARK.value,
  )?.id
}
