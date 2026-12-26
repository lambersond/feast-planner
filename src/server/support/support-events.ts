import 'server-only'
import { isMissing, stripeClient, webhookSecret } from './stripe-client'
import * as repository from './support-repository'
import { tierOf, toStored } from './utils'
import type { SupportFailure } from './types'
import type Stripe from 'stripe'

const UNAVAILABLE: SupportFailure = {
  error: 'SUPPORT_UNAVAILABLE',
  message: 'Stripe’s events can’t be read until its keys are set.',
}

const BAD_SIGNATURE: SupportFailure = {
  error: 'BAD_SIGNATURE',
  message: 'This event isn’t signed by Stripe.',
}

/**
 * Reads an event Stripe sent to the webhook, as it was sent, and records
 * what it says: a customer's subscription changed, so their tier may have,
 * or a customer was deleted. Says why it couldn't, if it couldn't.
 * Anything else Stripe sends is left alone.
 */
export async function receiveEvent(
  payload: string,
  signature: string | null,
): Promise<SupportFailure | undefined> {
  const stripe = stripeClient()
  const secret = webhookSecret()
  if (!stripe || !secret) return UNAVAILABLE
  if (!signature) return BAD_SIGNATURE

  let event: Stripe.Event
  try {
    event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      secret,
    )
  } catch {
    return BAD_SIGNATURE
  }
  await record(stripe, event)
}

async function record(stripe: Stripe, event: Stripe.Event) {
  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const { customer } = event.data.object
      await syncTier(
        stripe,
        typeof customer === 'string' ? customer : customer.id,
      )
      return
    }
    case 'customer.deleted': {
      await repository.forgetCustomer(event.data.object.id)
      return
    }
    default:
  }
}

// Stripe can send events late, twice, out of order or at once, so the tier
// comes from the customer's subscriptions as they are now, not from the
// event, read and written in turn with any other event's. A customer that's
// since been deleted has none
async function syncTier(stripe: Stripe, customer: string) {
  await repository.changeTier(customer, async db => {
    const subscriptions = await stripe.subscriptions
      .list({ customer, limit: 100 })
      .then(
        ({ data }) => data,
        (error: unknown) => {
          if (isMissing(error)) return []
          throw error
        },
      )
    await repository.setTier(customer, toStored(tierOf(subscriptions)), db)
  })
}
