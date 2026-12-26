/** @jest-environment node */
import Stripe from 'stripe'
import { TIER_PRODUCTS } from './constants'
import * as repository from './support-repository'
import { syncTier } from './tier-sync'
import type { SupportTier } from '@/constants/support'

jest.mock('server-only', () => ({}))
jest.mock('./support-repository', () => ({
  changeTier: jest.fn(),
  setTier: jest.fn(),
}))

const repo = jest.mocked(repository)

const CUSTOMER = 'cus_1'
// The transaction a change to a customer's tier runs in, in its turn
const TIER_TX = { transaction: 'tier' } as never

// A subscription to a tier's product, as Stripe lists it, with only what's
// read of it
const subscription = (tier: SupportTier) => ({
  status: 'active',
  items: { data: [{ price: { product: TIER_PRODUCTS[tier] } }] },
})

// What Stripe answers for a customer it doesn't have, as one since deleted
const noSuchCustomer = () =>
  new Stripe.errors.StripeInvalidRequestError({
    type: 'invalid_request_error',
    code: 'resource_missing',
    message: 'No such customer: cus_1',
  })

// Stripe, with only what syncing a tier uses of it
function fakeStripe() {
  return {
    subscriptions: { list: jest.fn(async () => ({ data: [] as unknown[] })) },
  }
}

let stripe: ReturnType<typeof fakeStripe>

const sync = () => syncTier(stripe as unknown as Stripe, CUSTOMER)

beforeEach(() => {
  stripe = fakeStripe()
  repo.changeTier.mockImplementation(async (_customer, change) =>
    change(TIER_TX),
  )
})

describe('server/support/tier-sync', () => {
  describe('syncTier', () => {
    it('records and gives the tier Stripe lists for the customer now, asking once, without its retries', async () => {
      stripe.subscriptions.list.mockResolvedValue({
        data: [subscription('delicious')],
      })

      await expect(sync()).resolves.toBe('delicious')
      expect(stripe.subscriptions.list).toHaveBeenCalledWith(
        { customer: CUSTOMER, limit: 100 },
        { maxNetworkRetries: 0 },
      )
      expect(repo.setTier).toHaveBeenCalledWith(CUSTOMER, 'DELICIOUS', TIER_TX)
    })

    it('asks Stripe in the customer’s turn, where the tier is set, so changes at once go one by one', async () => {
      await sync()

      expect(repo.changeTier).toHaveBeenCalledWith(
        CUSTOMER,
        expect.any(Function),
      )
      expect(
        stripe.subscriptions.list.mock.invocationCallOrder[0],
      ).toBeGreaterThan(repo.changeTier.mock.invocationCallOrder[0])
    })

    it.each([
      {
        when: 'Stripe lists no subscription now',
        answer: async () => ({ data: [] }),
      },
      {
        when: 'Stripe has since deleted the customer',
        answer: async () => {
          throw noSuchCustomer()
        },
      },
    ])('clears the tier, and gives none, when $when', async ({ answer }) => {
      stripe.subscriptions.list.mockImplementation(answer)

      await expect(sync()).resolves.toBeUndefined()
      expect(repo.setTier).toHaveBeenCalledWith(CUSTOMER, undefined, TIER_TX)
    })

    it.each([
      {
        what: 'Stripe can’t be reached',
        error: new Stripe.errors.StripeConnectionError({
          message: 'Request timed out',
        }),
      },
      {
        what: 'Stripe refuses for another reason',
        error: new Stripe.errors.StripeInvalidRequestError({
          type: 'invalid_request_error',
          code: 'parameter_invalid_empty',
          message: 'Invalid customer',
        }),
      },
    ])('fails, writing nothing, when $what', async ({ error }) => {
      stripe.subscriptions.list.mockRejectedValue(error)

      await expect(sync()).rejects.toBe(error)
      expect(repo.setTier).not.toHaveBeenCalled()
    })
  })
})
