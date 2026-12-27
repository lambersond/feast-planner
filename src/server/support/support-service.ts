import 'server-only'
import { PORTAL_MARK } from './constants'
import { isMissing, stripeClient } from './stripe-client'
import * as repository from './support-repository'
import { syncTier } from './tier-sync'
import { checkoutFor, fromStored, portalReturn, priceKeyFor } from './utils'
import type { SupporterRow, SupportFailure } from './types'
import type { PortalReturn } from '@/constants/support'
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
  return {
    available: stripeClient() !== undefined,
    tier: fromStored(supporter?.supportTier),
  }
}

/**
 * Starts paying for what the person chose: Stripe's Checkout page for it,
 * which sends them back to `origin` after. Someone who supports Feast
 * Planner at a tier already changes it in the portal instead, and a new
 * Checkout for a tier ends their others, as in another tab, so they're
 * never charged for two.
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
  const price = await priceFor(stripe, priceKeyFor(choice))
  if (!price) return UNAVAILABLE

  const customer = await customerFor(stripe, userId, supporter)
  // Asked of Stripe, and recorded, as the account may not have heard of a
  // tier yet: then Manage your support shows once the page looks again. A
  // customer made just now has none to ask about
  const kept = customer === supporter.stripeCustomerId
  if (choice.kind === 'tier' && kept && (await syncTier(stripe, customer))) {
    return ALREADY_SUPPORTING
  }
  const session = await stripe.checkout.sessions.create(
    checkoutFor(choice, customer, price, origin),
  )
  if (choice.kind === 'tier') {
    await endOtherTierCheckouts(stripe, customer, session.id)
  }
  return session.url ? { url: session.url } : UNAVAILABLE
}

/**
 * Stripe's Customer Portal for the person, where they change or cancel
 * their tier, change their card and see their invoices. It sends them back
 * after to the page on `origin` they opened it from, `returnTo`.
 */
export async function openPortal(
  userId: number,
  origin: string,
  returnTo: PortalReturn,
): Promise<StripePage | SupportFailure> {
  const stripe = stripeClient()
  if (!stripe) return UNAVAILABLE
  const supporter = await repository.supporterFor(userId)
  const customer = supporter?.stripeCustomerId
  if (!customer) return NOT_SUPPORTING

  const configuration = await portalSettings(stripe)
  try {
    const session = await stripe.billingPortal.sessions.create({
      customer,
      // eslint-disable-next-line camelcase -- Stripe's name for it
      return_url: portalReturn(origin, returnTo),
      configuration,
    })
    return { url: session.url }
  } catch (error) {
    const deleted =
      isMissing(error) &&
      (await deletedAtStripe(stripe, customer).catch(() => false))
    if (!deleted) throw error
    await repository.forgetCustomer(customer)
    return NOT_SUPPORTING
  }
}

// The person's Stripe customer: the one kept with their account, unless
// it's been deleted at Stripe, or else a new one
async function customerFor(
  stripe: Stripe,
  userId: number,
  supporter: SupporterRow,
) {
  const kept = supporter.stripeCustomerId
  if (kept && !(await deletedAtStripe(stripe, kept))) return kept
  if (kept) await repository.forgetCustomer(kept)
  return newCustomer(stripe, userId, supporter)
}

// Whether Stripe says the customer was deleted, as in its Dashboard, without
// Feast Planner hearing. Only that: Stripe also can't find a customer asked
// for with the other mode's key, which mustn't lose it
async function deletedAtStripe(stripe: Stripe, customer: string) {
  const found = await stripe.customers.retrieve(customer)
  return found.deleted === true
}

// A new Stripe customer for the person, kept with their account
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

// Ends the customer's other unpaid Checkout pages for a tier, so only the
// newest can be paid. It's done after the new one is made: two made at the
// same moment then end each other, which costs a retry, never a second
// subscription. One that's closed meanwhile can't be ended, and needn't be
async function endOtherTierCheckouts(
  stripe: Stripe,
  customer: string,
  newest: string,
) {
  const { data } = await stripe.checkout.sessions.list({
    customer,
    status: 'open',
    limit: 100,
  })
  await Promise.allSettled(
    data
      .filter(
        session => session.mode === 'subscription' && session.id !== newest,
      )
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
