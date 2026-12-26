/** @jest-environment node */
import { TIER_PRODUCTS } from './constants'
import { stripeClient } from './stripe-client'
import * as repository from './support-repository'
import { openPortal, startCheckout, supportState } from './support-service'
import { checkoutFor } from './utils'
import type { SupporterRow } from './types'
import type { SupportChoice } from '@/schemas/support-schema'
import type Stripe from 'stripe'

jest.mock('server-only', () => ({}))
jest.mock('./support-repository', () => ({
  supporterFor: jest.fn(),
  keepCustomer: jest.fn(),
  setTier: jest.fn(),
  forgetCustomer: jest.fn(),
}))
jest.mock('./stripe-client', () => ({ stripeClient: jest.fn() }))

const repo = jest.mocked(repository)
const client = jest.mocked(stripeClient)
const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})

const USER = 7
const ORIGIN = 'https://feast.example.com'
const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_1'
const PORTAL_URL = 'https://billing.stripe.com/p/session/test_1'

const TASTY_YEARLY: SupportChoice = {
  kind: 'tier',
  tier: 'tasty',
  interval: 'year',
}
const ONE_TIME: SupportChoice = { kind: 'once' }

// Someone who's never supported Feast Planner
const NEWCOMER: SupporterRow = {
  email: 'alex@example.com',
  name: 'Alex Smith',
  // eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
  stripeCustomerId: null,
  // eslint-disable-next-line unicorn/no-null -- as above
  supportTier: null,
}
// Someone with a Stripe customer, whose account hasn't heard of a tier
const CUSTOMER: SupporterRow = { ...NEWCOMER, stripeCustomerId: 'cus_kept' }

// A subscription Stripe lists that supports Feast Planner, with only what's
// read of it
const TASTY_SUBSCRIPTION = {
  status: 'active',
  items: { data: [{ price: { product: TIER_PRODUCTS.tasty } }] },
}

// Stripe, with only what support uses of it. Each price is named for its
// lookup key, so the one Checkout gets shows which was looked up
function fakeStripe() {
  return {
    customers: {
      create: jest.fn(async () => ({ id: 'cus_new' })),
      del: jest.fn(async () => ({ id: 'cus_new', deleted: true })),
    },
    subscriptions: { list: jest.fn(async () => ({ data: [] as unknown[] })) },
    prices: {
      list: jest.fn(async (params: Stripe.PriceListParams) => ({
        data: [{ id: `price_${params.lookup_keys?.[0]}` }],
      })),
    },
    checkout: {
      sessions: {
        create: jest.fn(async (): Promise<{ url?: string }> => ({
          url: CHECKOUT_URL,
        })),
        list: jest.fn(async () => ({ data: [] as unknown[] })),
        expire: jest.fn(async () => ({})),
      },
    },
    billingPortal: {
      sessions: { create: jest.fn(async () => ({ url: PORTAL_URL })) },
      configurations: {
        list: jest.fn(async () => ({ data: [] as unknown[] })),
      },
    },
  }
}

let stripe: ReturnType<typeof fakeStripe>

beforeEach(() => {
  stripe = fakeStripe()
  client.mockReturnValue(stripe as unknown as Stripe)
  repo.supporterFor.mockResolvedValue(CUSTOMER)
  repo.keepCustomer.mockResolvedValue(true)
})

describe('server/support/support-service', () => {
  describe('supportState', () => {
    it.each([
      {
        when: 'Stripe’s key isn’t set, though the account’s tier still shows',
        stripeSet: false,
        supporter: {
          ...NEWCOMER,
          stripeCustomerId: 'cus_kept',
          supportTier: 'CHEFS_KISS',
        },
        state: { available: false, tier: 'chefs-kiss', canManage: false },
      },
      {
        when: 'the person has a Stripe customer',
        stripeSet: true,
        supporter: { ...CUSTOMER, supportTier: 'TASTY' },
        state: { available: true, tier: 'tasty', canManage: true },
      },
      {
        when: 'the person has no Stripe customer',
        stripeSet: true,
        supporter: NEWCOMER,
        state: { available: true, canManage: false },
      },
      {
        when: 'the account isn’t found',
        stripeSet: true,
        supporter: undefined,
        state: { available: true, canManage: false },
      },
    ] as const)(
      'says what can be done when $when',
      async ({ stripeSet, supporter, state }) => {
        if (!stripeSet) client.mockReturnValue(undefined as never)
        repo.supporterFor.mockResolvedValue(supporter)

        await expect(supportState(USER)).resolves.toEqual(state)
        expect(repo.supporterFor).toHaveBeenCalledWith(USER)
      },
    )
  })

  describe('startCheckout', () => {
    it('is unavailable while Stripe’s key isn’t set', async () => {
      client.mockReturnValue(undefined as never)

      await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).resolves.toEqual(
        expect.objectContaining({ error: 'SUPPORT_UNAVAILABLE' }),
      )
    })

    it('says the account can’t be found when it’s gone, and makes nothing at Stripe', async () => {
      repo.supporterFor.mockResolvedValue(undefined as never)

      await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).resolves.toEqual(
        expect.objectContaining({ error: 'NO_ACCOUNT' }),
      )
      expect(stripe.customers.create).not.toHaveBeenCalled()
      expect(stripe.checkout.sessions.create).not.toHaveBeenCalled()
    })

    it('makes a Stripe customer for someone without one, keeps it with their account and checks out as it', async () => {
      repo.supporterFor.mockResolvedValue(NEWCOMER)

      await startCheckout(USER, TASTY_YEARLY, ORIGIN)

      expect(stripe.customers.create).toHaveBeenCalledWith({
        email: 'alex@example.com',
        name: 'Alex Smith',
      })
      expect(repo.keepCustomer).toHaveBeenCalledWith(USER, 'cus_new')
      expect(stripe.customers.del).not.toHaveBeenCalled()
      expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({ customer: 'cus_new' }),
      )
    })

    // eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
    it.each(['', null])(
      'leaves out the name when the account’s is %p',
      async name => {
        repo.supporterFor.mockResolvedValue({ ...NEWCOMER, name })

        await startCheckout(USER, TASTY_YEARLY, ORIGIN)

        expect(stripe.customers.create).toHaveBeenCalledWith({
          email: 'alex@example.com',
          name: undefined,
        })
      },
    )

    it('uses the Stripe customer the account has already', async () => {
      await startCheckout(USER, TASTY_YEARLY, ORIGIN)

      expect(stripe.customers.create).not.toHaveBeenCalled()
      expect(repo.keepCustomer).not.toHaveBeenCalled()
      expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({ customer: 'cus_kept' }),
      )
    })

    it('deletes the customer it made when another tab’s was kept first, and uses that one', async () => {
      repo.supporterFor
        .mockResolvedValueOnce(NEWCOMER)
        .mockResolvedValueOnce({ ...NEWCOMER, stripeCustomerId: 'cus_other' })
      repo.keepCustomer.mockResolvedValue(false)

      await startCheckout(USER, TASTY_YEARLY, ORIGIN)

      expect(stripe.customers.del).toHaveBeenCalledWith('cus_new')
      expect(stripe.subscriptions.list).toHaveBeenCalledWith({
        customer: 'cus_other',
        limit: 100,
      })
      expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({ customer: 'cus_other' }),
      )
    })

    it('throws when its customer wasn’t kept and the account has none', async () => {
      repo.supporterFor.mockResolvedValue(NEWCOMER)
      repo.keepCustomer.mockResolvedValue(false)

      await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).rejects.toThrow(
        'No Stripe customer was kept for the account',
      )
      expect(stripe.checkout.sessions.create).not.toHaveBeenCalled()
    })

    it('won’t start a tier for someone Stripe lists at one, before the account hears of it', async () => {
      stripe.subscriptions.list.mockResolvedValue({
        data: [TASTY_SUBSCRIPTION],
      })

      await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).resolves.toEqual(
        expect.objectContaining({ error: 'ALREADY_SUPPORTING' }),
      )
      expect(stripe.subscriptions.list).toHaveBeenCalledWith({
        customer: 'cus_kept',
        limit: 100,
      })
      expect(stripe.checkout.sessions.create).not.toHaveBeenCalled()
    })

    it('ends the customer’s unpaid Checkout for a tier, as in another tab, before starting one', async () => {
      stripe.checkout.sessions.list.mockResolvedValue({
        data: [
          { id: 'cs_other_tab', mode: 'subscription' },
          { id: 'cs_one_time', mode: 'payment' },
        ],
      })

      await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).resolves.toEqual({
        url: CHECKOUT_URL,
      })
      expect(stripe.checkout.sessions.list).toHaveBeenCalledWith({
        customer: 'cus_kept',
        status: 'open',
        limit: 100,
      })
      expect(stripe.checkout.sessions.expire).toHaveBeenCalledTimes(1)
      expect(stripe.checkout.sessions.expire).toHaveBeenCalledWith(
        'cs_other_tab',
      )
      expect(
        stripe.checkout.sessions.expire.mock.invocationCallOrder[0],
      ).toBeLessThan(
        stripe.checkout.sessions.create.mock.invocationCallOrder[0],
      )
    })

    it('still takes a one-time payment from someone supporting at a tier', async () => {
      stripe.subscriptions.list.mockResolvedValue({
        data: [TASTY_SUBSCRIPTION],
      })

      await expect(startCheckout(USER, ONE_TIME, ORIGIN)).resolves.toEqual({
        url: CHECKOUT_URL,
      })
      expect(stripe.checkout.sessions.list).not.toHaveBeenCalled()
    })

    it('is unavailable, and says why in the log, while Stripe has no active price for the choice', async () => {
      stripe.prices.list.mockResolvedValue({ data: [] })

      await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).resolves.toEqual(
        expect.objectContaining({ error: 'SUPPORT_UNAVAILABLE' }),
      )
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('"tasty_yearly"'),
      )
      expect(stripe.checkout.sessions.create).not.toHaveBeenCalled()
    })

    it.each([
      { what: 'a tier', choice: TASTY_YEARLY, priceKey: 'tasty_yearly' },
      {
        what: 'a one-time payment',
        choice: ONE_TIME,
        priceKey: 'support_once',
      },
    ])(
      'sends the person to Checkout for $what, at its active price',
      async ({ choice, priceKey }) => {
        await expect(startCheckout(USER, choice, ORIGIN)).resolves.toEqual({
          url: CHECKOUT_URL,
        })

        expect(stripe.prices.list).toHaveBeenCalledWith(
          // eslint-disable-next-line camelcase -- Stripe's name for it
          expect.objectContaining({ lookup_keys: [priceKey], active: true }),
        )
        expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
          checkoutFor(choice, 'cus_kept', `price_${priceKey}`, ORIGIN),
        )
      },
    )

    it('is unavailable when Stripe gives no page for the session', async () => {
      stripe.checkout.sessions.create.mockResolvedValue({})

      await expect(startCheckout(USER, ONE_TIME, ORIGIN)).resolves.toEqual(
        expect.objectContaining({ error: 'SUPPORT_UNAVAILABLE' }),
      )
    })
  })

  describe('openPortal', () => {
    it('is unavailable while Stripe’s key isn’t set', async () => {
      client.mockReturnValue(undefined as never)

      await expect(openPortal(USER, ORIGIN)).resolves.toEqual(
        expect.objectContaining({ error: 'SUPPORT_UNAVAILABLE' }),
      )
    })

    it('has nothing to manage for someone without a Stripe customer', async () => {
      repo.supporterFor.mockResolvedValue(NEWCOMER)

      await expect(openPortal(USER, ORIGIN)).resolves.toEqual(
        expect.objectContaining({ error: 'NOT_SUPPORTING' }),
      )
      expect(stripe.billingPortal.sessions.create).not.toHaveBeenCalled()
    })

    it('opens the portal with Feast Planner’s marked settings, back to the account page', async () => {
      stripe.billingPortal.configurations.list.mockResolvedValue({
        data: [
          { id: 'bpc_other', metadata: { feastPlanner: 'recipes' } },
          { id: 'bpc_support', metadata: { feastPlanner: 'support' } },
        ],
      })

      await expect(openPortal(USER, ORIGIN)).resolves.toEqual({
        url: PORTAL_URL,
      })
      expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith({
        customer: 'cus_kept',
        // eslint-disable-next-line camelcase -- Stripe's name for it
        return_url: 'https://feast.example.com/account',
        configuration: 'bpc_support',
      })
    })

    it('leaves the settings to Stripe’s Dashboard when none are marked', async () => {
      stripe.billingPortal.configurations.list.mockResolvedValue({
        data: [
          // eslint-disable-next-line unicorn/no-null -- settings made without metadata
          { id: 'bpc_default', metadata: null },
          { id: 'bpc_other', metadata: { feastPlanner: 'recipes' } },
        ],
      })

      await openPortal(USER, ORIGIN)

      expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith(
        expect.not.objectContaining({ configuration: expect.anything() }),
      )
    })
  })
})
