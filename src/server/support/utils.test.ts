/** @jest-environment node */
import { CHECKOUT_FLOWS, ONCE, TIER_PRODUCTS } from './constants'
import {
  checkoutFor,
  fromStored,
  portalReturn,
  priceKeyFor,
  supportPage,
  tierOf,
  toStored,
} from './utils'
import type { SupportChoice } from '@/schemas/support-schema'
import type Stripe from 'stripe'

const {
  tasty: TASTY,
  delicious: DELICIOUS,
  'chefs-kiss': CHEFS_KISS,
} = TIER_PRODUCTS

const ORIGIN = 'https://preview.feast.example'

// A subscription in a state, with an item at a price of each product
const subscription = (
  status: Stripe.Subscription.Status,
  ...products: Stripe.Price['product'][]
) =>
  ({
    status,
    items: { data: products.map(product => ({ price: { product } })) },
  }) as unknown as Stripe.Subscription

const tier = (
  name: Extract<SupportChoice, { kind: 'tier' }>['tier'],
  interval: Extract<SupportChoice, { kind: 'tier' }>['interval'],
): SupportChoice => ({ kind: 'tier', tier: name, interval })

const ONE_TIME: SupportChoice = { kind: 'once' }

describe('server/support/utils', () => {
  describe('tierOf', () => {
    it('finds no tier for a customer with no subscriptions', () => {
      expect(tierOf([])).toBeUndefined()
    })

    // While it's past due, Stripe is still trying the card
    it.each(['active', 'trialing', 'past_due'] as const)(
      'counts a subscription that’s %s',
      status => {
        expect(tierOf([subscription(status, DELICIOUS)])).toBe('delicious')
      },
    )

    it.each([
      'canceled',
      'incomplete',
      'incomplete_expired',
      'unpaid',
      'paused',
    ] as const)('doesn’t count a subscription that’s %s', status => {
      expect(tierOf([subscription(status, DELICIOUS)])).toBeUndefined()
    })

    // The highest is in the middle, neither first nor last
    it.each([
      [
        'across subscriptions',
        [
          subscription('active', TASTY),
          subscription('trialing', CHEFS_KISS),
          subscription('active', DELICIOUS),
        ],
        'chefs-kiss',
      ],
      [
        'across one subscription’s items',
        [subscription('active', TASTY, CHEFS_KISS, DELICIOUS)],
        'chefs-kiss',
      ],
      [
        'of those still running',
        [subscription('canceled', CHEFS_KISS), subscription('active', TASTY)],
        'tasty',
      ],
    ])('takes the highest tier %s', (_, subscriptions, highest) => {
      expect(tierOf(subscriptions)).toBe(highest)
    })

    it('leaves out products that aren’t a tier', () => {
      expect(
        tierOf([subscription('active', ONCE.product, 'prod_other')]),
      ).toBeUndefined()
      expect(tierOf([subscription('active', 'prod_other', TASTY)])).toBe(
        'tasty',
      )
    })

    it('reads a product Stripe gave in full, not only its id', () => {
      const product = { id: CHEFS_KISS, object: 'product' } as Stripe.Product

      expect(tierOf([subscription('active', product)])).toBe('chefs-kiss')
    })
  })

  describe('toStored and fromStored', () => {
    it.each([
      ['tasty', 'TASTY'],
      ['delicious', 'DELICIOUS'],
      ['chefs-kiss', 'CHEFS_KISS'],
      // No tier, as none
      [undefined, undefined],
    ] as const)('stores %s as %s, and reads it back', (name, stored) => {
      expect(toStored(name)).toBe(stored)
      expect(fromStored(stored)).toBe(name)
    })

    it('reads an empty column as no tier', () => {
      // eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
      expect(fromStored(null)).toBeUndefined()
    })
  })

  describe('priceKeyFor', () => {
    it.each([
      ['Tasty each month', 'tasty_monthly', tier('tasty', 'month')],
      ['Tasty each year', 'tasty_yearly', tier('tasty', 'year')],
      ['Delicious each month', 'delicious_monthly', tier('delicious', 'month')],
      ['Delicious each year', 'delicious_yearly', tier('delicious', 'year')],
      [
        'Chef’s kiss each month',
        'chefs_kiss_monthly',
        tier('chefs-kiss', 'month'),
      ],
      [
        'Chef’s kiss each year',
        'chefs_kiss_yearly',
        tier('chefs-kiss', 'year'),
      ],
      ['a one-time payment', 'support_once', ONE_TIME],
    ])('prices %s by the key %s', (_, key, choice) => {
      expect(priceKeyFor(choice)).toBe(key)
    })
  })

  describe('supportPage', () => {
    it.each([
      ['saying how Stripe sent them back', 'paid', '/support?support=paid'],
      ['saying nothing when they didn’t pay', undefined, '/support'],
    ] as const)(
      'is the support page on the site they started from, %s',
      (_, from, path) => {
        expect(supportPage('http://localhost:3000', from)).toBe(
          `http://localhost:3000${path}`,
        )
      },
    )
  })

  describe('portalReturn', () => {
    // The account page opens its support drawer from ?open=support
    it.each([
      ['account', '/account?open=support'],
      ['support', '/support'],
    ] as const)('is the %s page on the site they started from', (to, path) => {
      expect(portalReturn(ORIGIN, to)).toBe(`${ORIGIN}${path}`)
    })
  })

  describe('checkoutFor', () => {
    // Neither sets payment_method_types, so Stripe offers the ways to pay
    // turned on in its Dashboard. Either goes back to the support page on
    // the site they started from, saying whether they paid, and for what
    /* eslint-disable camelcase -- Stripe's names for them */
    const backWithoutPaying = { cancel_url: `${ORIGIN}/support` }

    it('starts a subscription to a tier, back to the support page saying they subscribed', () => {
      expect(
        checkoutFor(
          tier('delicious', 'year'),
          'cus_test1',
          'price_test1',
          ORIGIN,
        ),
      ).toStrictEqual({
        customer: 'cus_test1',
        line_items: [{ price: 'price_test1', quantity: 1 }],
        success_url: `${ORIGIN}/support?support=subscribed`,
        ...backWithoutPaying,
        mode: 'subscription',
        integration_identifier: CHECKOUT_FLOWS.tier,
      })
    })

    it('takes a one-time payment with a Pay button, never Donate, back to the support page saying they paid', () => {
      expect(
        checkoutFor(ONE_TIME, 'cus_test1', 'price_test2', ORIGIN),
      ).toStrictEqual({
        customer: 'cus_test1',
        line_items: [{ price: 'price_test2', quantity: 1 }],
        success_url: `${ORIGIN}/support?support=paid`,
        ...backWithoutPaying,
        mode: 'payment',
        submit_type: 'pay',
        integration_identifier: CHECKOUT_FLOWS.once,
      })
    })
    /* eslint-enable camelcase */
  })
})
