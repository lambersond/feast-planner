/** @jest-environment node */
import Stripe from 'stripe'
import { stripeClient } from './stripe-client'
import * as repository from './support-repository'
import { openPortal, startCheckout, supportState } from './support-service'
import { syncTier } from './tier-sync'
import { checkoutFor } from './utils'
import type { SupporterRow } from './types'
import type { SupportChoice } from '@/schemas/support-schema'

jest.mock('server-only', () => ({}))
jest.mock('./support-repository', () => ({
  supporterFor: jest.fn(),
  keepCustomer: jest.fn(),
  forgetCustomer: jest.fn(),
}))
// Keeps isMissing, so Stripe's own errors are told apart as they would be
jest.mock('./stripe-client', () => ({
  ...jest.requireActual('./stripe-client'),
  stripeClient: jest.fn(),
}))
jest.mock('./tier-sync', () => ({ syncTier: jest.fn() }))

const repo = jest.mocked(repository)
const client = jest.mocked(stripeClient)
const sync = jest.mocked(syncTier)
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

// What Stripe answers for a customer it can't find: one deleted in its
// Dashboard, to anything but asking for it, or one of the other mode's
const noSuchCustomer = () =>
  new Stripe.errors.StripeInvalidRequestError({
    type: 'invalid_request_error',
    code: 'resource_missing',
    message: 'No such customer: cus_kept',
  })

// Stripe out of reach, which says nothing of whether it has the customer
const timedOut = () =>
  new Stripe.errors.StripeConnectionError({ message: 'Request timed out' })

// Stripe, with only what support uses of it. Each price is named for its
// lookup key, so the one Checkout gets shows which was looked up
function fakeStripe() {
  return {
    customers: {
      retrieve: jest.fn(async (): Promise<{ id: string; deleted?: true }> => ({
        id: 'cus_kept',
      })),
      create: jest.fn(async () => ({ id: 'cus_new' })),
      del: jest.fn(async () => ({ id: 'cus_new', deleted: true })),
    },
    prices: {
      list: jest.fn(async (params: Stripe.PriceListParams) => ({
        data: [{ id: `price_${params.lookup_keys?.[0]}` }],
      })),
    },
    checkout: {
      sessions: {
        create: jest.fn(async (): Promise<{ id: string; url?: string }> => ({
          id: 'cs_new',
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
  // Stripe has the customer at no tier
  sync.mockResolvedValue(undefined as never)
})

describe('server/support/support-service', () => {
  describe('supportState', () => {
    it.each([
      {
        when: 'Stripe’s key isn’t set, though the account’s tier still shows',
        stripeSet: false,
        supporter: { ...CUSTOMER, supportTier: 'CHEFS_KISS' },
        state: { available: false, tier: 'chefs-kiss' },
      },
      {
        when: 'the account has a tier',
        stripeSet: true,
        supporter: { ...CUSTOMER, supportTier: 'TASTY' },
        state: { available: true, tier: 'tasty' },
      },
      {
        when: 'the account has a Stripe customer but no tier, as after paying once',
        stripeSet: true,
        supporter: CUSTOMER,
        state: { available: true },
      },
      {
        when: 'the account isn’t found',
        stripeSet: true,
        supporter: undefined,
        state: { available: true },
      },
    ] as const)(
      'says whether support is available, and at what tier, when $when',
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

    it('makes a Stripe customer for someone without one, keeps it with their account and checks out as it, with no tier to ask about', async () => {
      repo.supporterFor.mockResolvedValue(NEWCOMER)

      await startCheckout(USER, TASTY_YEARLY, ORIGIN)

      expect(sync).not.toHaveBeenCalled()
      expect(stripe.customers.create).toHaveBeenCalledWith({
        email: 'alex@example.com',
        name: 'Alex Smith',
      })
      expect(repo.keepCustomer).toHaveBeenCalledWith(USER, 'cus_new')
      expect(stripe.customers.retrieve).not.toHaveBeenCalled()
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

    it('uses the Stripe customer the account has already, while Stripe hasn’t deleted it', async () => {
      await startCheckout(USER, TASTY_YEARLY, ORIGIN)

      expect(stripe.customers.retrieve).toHaveBeenCalledWith('cus_kept')
      expect(repo.forgetCustomer).not.toHaveBeenCalled()
      expect(stripe.customers.create).not.toHaveBeenCalled()
      expect(repo.keepCustomer).not.toHaveBeenCalled()
      expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({ customer: 'cus_kept' }),
      )
    })

    it('forgets the account’s Stripe customer and checks out as a new one when Stripe has deleted it', async () => {
      stripe.customers.retrieve.mockResolvedValue({
        id: 'cus_kept',
        deleted: true,
      })

      await startCheckout(USER, TASTY_YEARLY, ORIGIN)

      expect(repo.forgetCustomer).toHaveBeenCalledWith('cus_kept')
      expect(repo.keepCustomer).toHaveBeenCalledWith(USER, 'cus_new')
      // A new customer is kept only for an account without one
      expect(repo.forgetCustomer.mock.invocationCallOrder[0]).toBeLessThan(
        repo.keepCustomer.mock.invocationCallOrder[0],
      )
      expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({ customer: 'cus_new' }),
      )
    })

    it.each([
      {
        what: 'can’t find it, as with the other mode’s key',
        error: noSuchCustomer(),
      },
      { what: 'can’t be reached', error: timedOut() },
    ])(
      'fails, keeping the account’s Stripe customer, when Stripe $what',
      async ({ error }) => {
        stripe.customers.retrieve.mockRejectedValue(error)

        await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).rejects.toBe(
          error,
        )
        expect(repo.forgetCustomer).not.toHaveBeenCalled()
        expect(stripe.customers.create).not.toHaveBeenCalled()
        expect(stripe.checkout.sessions.create).not.toHaveBeenCalled()
      },
    )

    it('deletes the customer it made when another tab’s was kept first, and uses that one, new too, so not asked about', async () => {
      repo.supporterFor
        .mockResolvedValueOnce(NEWCOMER)
        .mockResolvedValueOnce({ ...NEWCOMER, stripeCustomerId: 'cus_other' })
      repo.keepCustomer.mockResolvedValue(false)

      await startCheckout(USER, TASTY_YEARLY, ORIGIN)

      expect(stripe.customers.del).toHaveBeenCalledWith('cus_new')
      expect(sync).not.toHaveBeenCalled()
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

    it('syncs the customer’s tier with Stripe, and checks out for a tier when they have none', async () => {
      await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).resolves.toEqual({
        url: CHECKOUT_URL,
      })
      expect(sync).toHaveBeenCalledWith(stripe, 'cus_kept')
      expect(sync.mock.invocationCallOrder[0]).toBeLessThan(
        stripe.checkout.sessions.create.mock.invocationCallOrder[0],
      )
    })

    it('won’t start a tier for someone Stripe has at one, though the account hadn’t heard of it', async () => {
      sync.mockResolvedValue('tasty')

      await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).resolves.toEqual(
        expect.objectContaining({ error: 'ALREADY_SUPPORTING' }),
      )
      expect(sync).toHaveBeenCalledWith(stripe, 'cus_kept')
      expect(stripe.checkout.sessions.create).not.toHaveBeenCalled()
    })

    it('ends the customer’s other unpaid Checkout for a tier, as in another tab, once the new one is made', async () => {
      stripe.checkout.sessions.list.mockResolvedValue({
        data: [
          { id: 'cs_new', mode: 'subscription' },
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
      // After, so two made at once end each other rather than both staying
      // open to be paid
      expect(
        stripe.checkout.sessions.list.mock.invocationCallOrder[0],
      ).toBeGreaterThan(
        stripe.checkout.sessions.create.mock.invocationCallOrder[0],
      )
    })

    it('still opens the new Checkout when another tab’s closed before it could be ended', async () => {
      stripe.checkout.sessions.list.mockResolvedValue({
        data: [{ id: 'cs_other_tab', mode: 'subscription' }],
      })
      stripe.checkout.sessions.expire.mockRejectedValue(
        new Error('This Checkout Session is not open'),
      )

      await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).resolves.toEqual({
        url: CHECKOUT_URL,
      })
    })

    it('takes a one-time payment without asking Stripe for a tier, or ending other Checkouts', async () => {
      await expect(startCheckout(USER, ONE_TIME, ORIGIN)).resolves.toEqual({
        url: CHECKOUT_URL,
      })
      expect(sync).not.toHaveBeenCalled()
      expect(stripe.checkout.sessions.list).not.toHaveBeenCalled()
    })

    it('is unavailable, and says why in the log, while Stripe has no active price for the choice, before making a customer', async () => {
      repo.supporterFor.mockResolvedValue(NEWCOMER)
      stripe.prices.list.mockResolvedValue({ data: [] })

      await expect(startCheckout(USER, TASTY_YEARLY, ORIGIN)).resolves.toEqual(
        expect.objectContaining({ error: 'SUPPORT_UNAVAILABLE' }),
      )
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('"tasty_yearly"'),
      )
      expect(stripe.customers.create).not.toHaveBeenCalled()
      expect(repo.keepCustomer).not.toHaveBeenCalled()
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
      stripe.checkout.sessions.create.mockResolvedValue({ id: 'cs_new' })

      await expect(startCheckout(USER, ONE_TIME, ORIGIN)).resolves.toEqual(
        expect.objectContaining({ error: 'SUPPORT_UNAVAILABLE' }),
      )
    })
  })

  describe('openPortal', () => {
    it('is unavailable while Stripe’s key isn’t set', async () => {
      client.mockReturnValue(undefined as never)

      await expect(openPortal(USER, ORIGIN, 'account')).resolves.toEqual(
        expect.objectContaining({ error: 'SUPPORT_UNAVAILABLE' }),
      )
    })

    it('has nothing to manage for someone without a Stripe customer', async () => {
      repo.supporterFor.mockResolvedValue(NEWCOMER)

      await expect(openPortal(USER, ORIGIN, 'account')).resolves.toEqual(
        expect.objectContaining({ error: 'NOT_SUPPORTING' }),
      )
      expect(stripe.billingPortal.sessions.create).not.toHaveBeenCalled()
    })

    it.each([
      ['the account page’s support drawer', 'account', '/account?open=support'],
      ['the support page', 'support', '/support'],
    ] as const)(
      'opens the portal with Feast Planner’s marked settings, back to %s it was opened from',
      async (_, returnTo, path) => {
        stripe.billingPortal.configurations.list.mockResolvedValue({
          data: [
            { id: 'bpc_other', metadata: { feastPlanner: 'recipes' } },
            { id: 'bpc_support', metadata: { feastPlanner: 'support' } },
          ],
        })

        await expect(openPortal(USER, ORIGIN, returnTo)).resolves.toEqual({
          url: PORTAL_URL,
        })
        expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith({
          customer: 'cus_kept',
          // eslint-disable-next-line camelcase -- Stripe's name for it
          return_url: `https://feast.example.com${path}`,
          configuration: 'bpc_support',
        })
      },
    )

    it('leaves the settings to Stripe’s Dashboard when none are marked', async () => {
      stripe.billingPortal.configurations.list.mockResolvedValue({
        data: [
          // eslint-disable-next-line unicorn/no-null -- settings made without metadata
          { id: 'bpc_default', metadata: null },
          { id: 'bpc_other', metadata: { feastPlanner: 'recipes' } },
        ],
      })

      await openPortal(USER, ORIGIN, 'account')

      expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith(
        expect.not.objectContaining({ configuration: expect.anything() }),
      )
    })

    it('forgets a Stripe customer Stripe can’t find and says was deleted, leaving nothing to manage', async () => {
      stripe.billingPortal.sessions.create.mockRejectedValue(noSuchCustomer())
      stripe.customers.retrieve.mockResolvedValue({
        id: 'cus_kept',
        deleted: true,
      })

      await expect(openPortal(USER, ORIGIN, 'account')).resolves.toEqual(
        expect.objectContaining({ error: 'NOT_SUPPORTING' }),
      )
      expect(stripe.customers.retrieve).toHaveBeenCalledWith('cus_kept')
      expect(repo.forgetCustomer).toHaveBeenCalledWith('cus_kept')
    })

    it('fails, keeping the Stripe customer, when Stripe can’t find it but hasn’t deleted it, as with the other mode’s key', async () => {
      const error = noSuchCustomer()
      stripe.billingPortal.sessions.create.mockRejectedValue(error)

      await expect(openPortal(USER, ORIGIN, 'account')).rejects.toBe(error)
      expect(stripe.customers.retrieve).toHaveBeenCalledWith('cus_kept')
      expect(repo.forgetCustomer).not.toHaveBeenCalled()
    })

    it('fails with Stripe’s first answer, keeping the customer, when it can’t then say whether it deleted it', async () => {
      const error = noSuchCustomer()
      stripe.billingPortal.sessions.create.mockRejectedValue(error)
      stripe.customers.retrieve.mockRejectedValue(timedOut())

      await expect(openPortal(USER, ORIGIN, 'account')).rejects.toBe(error)
      expect(repo.forgetCustomer).not.toHaveBeenCalled()
    })

    it('fails, keeping the Stripe customer and asking nothing more, when Stripe can’t open the portal for another reason', async () => {
      const error = timedOut()
      stripe.billingPortal.sessions.create.mockRejectedValue(error)

      await expect(openPortal(USER, ORIGIN, 'account')).rejects.toBe(error)
      expect(stripe.customers.retrieve).not.toHaveBeenCalled()
      expect(repo.forgetCustomer).not.toHaveBeenCalled()
    })
  })
})
