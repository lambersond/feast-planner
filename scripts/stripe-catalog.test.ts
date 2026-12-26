/** @jest-environment node */
import { CATALOG, makeCatalog } from './stripe-catalog.mjs'
import {
  PAY_WHAT_YOU_WANT,
  SUPPORT_PRICES,
  SUPPORT_TIERS,
} from '@/constants/support'
import {
  ONCE,
  PORTAL_MARK,
  TIER_PRICE_KEYS,
  TIER_PRODUCTS,
} from '@/server/support/constants'
import type Stripe from 'stripe'

// A Stripe account with the products and prices named, and no portal
// settings, recording what's made
function stripeWith(
  products: string[] = [],
  prices: Partial<Stripe.Price>[] = [],
) {
  let made = 0
  return {
    products: {
      retrieve: jest.fn(async (id: string) => {
        if (products.includes(id)) return { id }
        throw Object.assign(new Error('No such product'), {
          code: 'resource_missing',
        })
      }),
      create: jest.fn(async () => ({})),
    },
    prices: {
      list: jest.fn(async () => ({ data: prices })),
      create: jest.fn(async () => ({ id: `price_new${++made}` })),
    },
    billingPortal: {
      configurations: {
        list: jest.fn(async () => ({ data: [] as unknown[] })),
        create: jest.fn(async () => ({})),
        update: jest.fn(async () => ({})),
      },
    },
  }
}

// Each price the catalog has, as Stripe has it
/* eslint-disable camelcase -- Stripe's names for a price's fields */
const pricesMade = (): Partial<Stripe.Price>[] =>
  CATALOG.flatMap(({ prices }) =>
    prices.map(price =>
      'custom' in price
        ? {
            id: `price_${price.key}`,
            lookup_key: price.key,
            custom_unit_amount: price.custom,
          }
        : {
            id: `price_${price.key}`,
            lookup_key: price.key,
            unit_amount: price.amount,
            recurring: { interval: price.interval } as Stripe.Price.Recurring,
          },
    ),
  )
/* eslint-enable camelcase */

const run = (stripe: ReturnType<typeof stripeWith>) => {
  const said: string[] = []
  return makeCatalog(stripe as never, line => said.push(line)).then(() => said)
}

describe('scripts/stripe-catalog', () => {
  it('sells what the account page shows, by the server’s names for it', () => {
    const tiers = SUPPORT_TIERS.map(tier => ({
      product: TIER_PRODUCTS[tier],
      name: SUPPORT_PRICES[tier].name,
      prices: [
        {
          key: TIER_PRICE_KEYS[tier].month,
          amount: SUPPORT_PRICES[tier].month * 100,
          interval: 'month',
        },
        {
          key: TIER_PRICE_KEYS[tier].year,
          amount: SUPPORT_PRICES[tier].year * 100,
          interval: 'year',
        },
      ],
    }))
    const { minimum, preset, maximum } = PAY_WHAT_YOU_WANT
    const once = {
      product: ONCE.product,
      name: 'Pay what you want',
      prices: [
        {
          key: ONCE.priceKey,
          custom: {
            minimum: minimum * 100,
            preset: preset * 100,
            maximum: maximum * 100,
          },
        },
      ],
    }

    expect(CATALOG).toEqual([...tiers, once])
  })

  it('makes each product and price, taking over an archived price’s lookup key, and the marked portal settings', async () => {
    const stripe = stripeWith()

    await run(stripe)

    expect(stripe.products.create).toHaveBeenCalledTimes(4)
    expect(stripe.products.create).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'support_tasty', name: 'Tasty' }),
    )
    expect(stripe.prices.create).toHaveBeenCalledTimes(7)
    /* eslint-disable camelcase -- Stripe's names for a price's fields */
    expect(stripe.prices.create).toHaveBeenCalledWith({
      product: 'support_tasty',
      currency: 'usd',
      lookup_key: 'tasty_monthly',
      transfer_lookup_key: true,
      unit_amount: 300,
      recurring: { interval: 'month' },
    })
    expect(stripe.prices.create).toHaveBeenCalledWith({
      product: 'support_once',
      currency: 'usd',
      lookup_key: 'support_once',
      transfer_lookup_key: true,
      custom_unit_amount: {
        enabled: true,
        minimum: 300,
        preset: 1000,
        maximum: 50_000,
      },
    })
    /* eslint-enable camelcase */
    const [settings] = stripe.billingPortal.configurations.create.mock
      .calls[0] as unknown as [Stripe.BillingPortal.ConfigurationCreateParams]
    expect(settings.metadata).toEqual({ [PORTAL_MARK.key]: PORTAL_MARK.value })
    expect(settings.features.subscription_update?.products).toEqual([
      { product: 'support_tasty', prices: ['price_new1', 'price_new2'] },
      { product: 'support_delicious', prices: ['price_new3', 'price_new4'] },
      { product: 'support_chefs_kiss', prices: ['price_new5', 'price_new6'] },
    ])
  })

  it('makes nothing that’s there, and brings the portal settings up to date', async () => {
    const stripe = stripeWith(
      CATALOG.map(({ product }) => product),
      pricesMade(),
    )
    stripe.billingPortal.configurations.list.mockResolvedValue({
      data: [{ id: 'bpc_1', metadata: { feastPlanner: 'support' } }],
    })

    const said = await run(stripe)

    expect(stripe.products.create).not.toHaveBeenCalled()
    expect(stripe.prices.create).not.toHaveBeenCalled()
    expect(stripe.billingPortal.configurations.create).not.toHaveBeenCalled()
    expect(stripe.billingPortal.configurations.update).toHaveBeenCalledWith(
      'bpc_1',
      expect.objectContaining({ metadata: { feastPlanner: 'support' } }),
    )
    expect(said).not.toContainEqual(expect.stringMatching(/differs/))
  })

  it('says which price differs from the catalog, without changing it', async () => {
    const prices = pricesMade().map(price =>
      price.lookup_key === 'tasty_monthly'
        ? // eslint-disable-next-line camelcase -- Stripe's name for it
          { ...price, unit_amount: 400 }
        : price,
    )
    const stripe = stripeWith(
      CATALOG.map(({ product }) => product),
      prices,
    )

    const said = await run(stripe)

    expect(said).toContain(
      'Price tasty_monthly differs from the catalog: archive it in Stripe’s Dashboard, then run this again',
    )
    expect(stripe.prices.create).not.toHaveBeenCalled()
  })

  it('stops at any other error from Stripe', async () => {
    const stripe = stripeWith()
    stripe.products.retrieve.mockRejectedValue(new Error('Stripe is down'))

    await expect(run(stripe)).rejects.toThrow('Stripe is down')
    expect(stripe.products.create).not.toHaveBeenCalled()
  })
})
