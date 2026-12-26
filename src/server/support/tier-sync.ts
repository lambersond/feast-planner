import 'server-only'
import { isMissing } from './stripe-client'
import * as repository from './support-repository'
import { tierOf, toStored } from './utils'
import type { SupportTier } from '@/constants/support'
import type Stripe from 'stripe'

/**
 * Records the tier a Stripe customer supports Feast Planner at, and gives
 * it: from their subscriptions as Stripe has them now, as events can come
 * late, twice, out of order or at once, read and written in turn with any
 * other change to it. A customer since deleted has none. Stripe is asked
 * once, without its retries, which could outlast the turn; a failure is
 * thrown, so Stripe sends its event again.
 */
export function syncTier(
  stripe: Stripe,
  customer: string,
): Promise<SupportTier | undefined> {
  return repository.changeTier(customer, async db => {
    const subscriptions = await stripe.subscriptions
      .list({ customer, limit: 100 }, { maxNetworkRetries: 0 })
      .then(
        ({ data }) => data,
        (error: unknown) => {
          if (isMissing(error)) return []
          throw error
        },
      )
    const tier = tierOf(subscriptions)
    await repository.setTier(customer, toStored(tier), db)
    return tier
  })
}
