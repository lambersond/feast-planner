/** @jest-environment node */
import Stripe from 'stripe'
import { TIER_PRODUCTS } from './constants'
import { stripeClient, webhookSecret } from './stripe-client'
import { receiveEvent } from './support-events'
import * as repository from './support-repository'
import type { SupportTier } from '@/constants/support'

jest.mock('server-only', () => ({}))
jest.mock('./support-repository', () => ({
  supporterFor: jest.fn(),
  keepCustomer: jest.fn(),
  changeTier: jest.fn(),
  setTier: jest.fn(),
  forgetCustomer: jest.fn(),
}))
// Keeps isMissing, so Stripe's own errors are told apart as they would be
jest.mock('./stripe-client', () => ({
  ...jest.requireActual('./stripe-client'),
  stripeClient: jest.fn(),
  webhookSecret: jest.fn(),
}))

const repo = jest.mocked(repository)
const client = jest.mocked(stripeClient)
const secret = jest.mocked(webhookSecret)

const SECRET = 'whsec_test_secret'
const PAYLOAD = '{"id":"evt_test_1"}'
const SIGNATURE = 't=1767225600,v1=fake_signature'
// The transaction a change to a customer's tier runs in, in its turn
const TIER_TX = { transaction: 'tier' } as never

// A subscription to a tier's product, as Stripe gives it, with only what's
// read of it
const subscription = (
  tier: SupportTier,
  customer: string | { id: string } = 'cus_1',
) => ({
  customer,
  status: 'active',
  items: { data: [{ price: { product: TIER_PRODUCTS[tier] } }] },
})

// An event Stripe signed, with only what's read of it
const event = (type: string, object: object) =>
  ({ id: 'evt_test_1', type, data: { object } }) as unknown as Stripe.Event

// Stripe, with only what reading its events uses of it
function fakeStripe() {
  return {
    webhooks: { constructEventAsync: jest.fn() },
    subscriptions: { list: jest.fn(async () => ({ data: [] as unknown[] })) },
  }
}

let stripe: ReturnType<typeof fakeStripe>

const receiving = (received: Stripe.Event) =>
  stripe.webhooks.constructEventAsync.mockResolvedValue(received)

beforeEach(() => {
  stripe = fakeStripe()
  client.mockReturnValue(stripe as unknown as Stripe)
  secret.mockReturnValue(SECRET)
  repo.changeTier.mockImplementation(async (_customer, change) =>
    change(TIER_TX),
  )
})

describe('server/support/support-events', () => {
  describe('receiveEvent', () => {
    it.each([
      { what: 'Stripe’s key', key: false, webhook: SECRET },
      { what: 'the webhook’s secret', key: true, webhook: undefined },
    ])('can’t read events without $what', async ({ key, webhook }) => {
      if (!key) client.mockReturnValue(undefined as never)
      secret.mockReturnValue(webhook)

      await expect(receiveEvent(PAYLOAD, SIGNATURE)).resolves.toEqual(
        expect.objectContaining({ error: 'SUPPORT_UNAVAILABLE' }),
      )
      expect(stripe.webhooks.constructEventAsync).not.toHaveBeenCalled()
    })

    it('refuses an event without Stripe’s signature', async () => {
      // eslint-disable-next-line unicorn/no-null -- what a request without the header gives
      await expect(receiveEvent(PAYLOAD, null)).resolves.toEqual(
        expect.objectContaining({ error: 'BAD_SIGNATURE' }),
      )
      expect(stripe.webhooks.constructEventAsync).not.toHaveBeenCalled()
    })

    it('refuses an event whose signature doesn’t check out, and records nothing', async () => {
      stripe.webhooks.constructEventAsync.mockRejectedValue(
        new Stripe.errors.StripeSignatureVerificationError(SIGNATURE, PAYLOAD),
      )

      await expect(receiveEvent(PAYLOAD, SIGNATURE)).resolves.toEqual(
        expect.objectContaining({ error: 'BAD_SIGNATURE' }),
      )
      expect(stripe.subscriptions.list).not.toHaveBeenCalled()
      expect(repo.setTier).not.toHaveBeenCalled()
    })

    it.each([
      'customer.subscription.created',
      'customer.subscription.updated',
      'customer.subscription.deleted',
    ])(
      'sets the tier from the subscriptions Stripe lists now, on %s',
      async type => {
        receiving(event(type, subscription('tasty')))
        stripe.subscriptions.list.mockResolvedValue({
          data: [subscription('delicious')],
        })

        await expect(receiveEvent(PAYLOAD, SIGNATURE)).resolves.toBeUndefined()
        expect(stripe.webhooks.constructEventAsync).toHaveBeenCalledWith(
          PAYLOAD,
          SIGNATURE,
          SECRET,
        )
        expect(stripe.subscriptions.list).toHaveBeenCalledWith({
          customer: 'cus_1',
          limit: 100,
        })
        expect(repo.setTier).toHaveBeenCalledWith('cus_1', 'DELICIOUS', TIER_TX)
      },
    )

    it('reads Stripe’s subscriptions in the customer’s turn, where the tier is set, so events at once go one by one', async () => {
      receiving(event('customer.subscription.updated', subscription('tasty')))

      await receiveEvent(PAYLOAD, SIGNATURE)

      expect(repo.changeTier).toHaveBeenCalledWith(
        'cus_1',
        expect.any(Function),
      )
      expect(
        stripe.subscriptions.list.mock.invocationCallOrder[0],
      ).toBeGreaterThan(repo.changeTier.mock.invocationCallOrder[0])
    })

    it('clears the tier when Stripe lists no subscription now, whatever the event says', async () => {
      receiving(event('customer.subscription.updated', subscription('tasty')))

      await receiveEvent(PAYLOAD, SIGNATURE)

      expect(repo.setTier).toHaveBeenCalledWith('cus_1', undefined, TIER_TX)
    })

    it('reads the customer’s id when the event gives the whole customer', async () => {
      receiving(
        event(
          'customer.subscription.created',
          subscription('tasty', { id: 'cus_1' }),
        ),
      )
      stripe.subscriptions.list.mockResolvedValue({
        data: [subscription('tasty')],
      })

      await receiveEvent(PAYLOAD, SIGNATURE)

      expect(stripe.subscriptions.list).toHaveBeenCalledWith({
        customer: 'cus_1',
        limit: 100,
      })
      expect(repo.setTier).toHaveBeenCalledWith('cus_1', 'TASTY', TIER_TX)
    })

    it('clears the tier of a customer Stripe has since deleted', async () => {
      receiving(event('customer.subscription.deleted', subscription('tasty')))
      stripe.subscriptions.list.mockRejectedValue(
        new Stripe.errors.StripeInvalidRequestError({
          type: 'invalid_request_error',
          code: 'resource_missing',
          message: 'No such customer: cus_1',
        }),
      )

      await expect(receiveEvent(PAYLOAD, SIGNATURE)).resolves.toBeUndefined()
      expect(repo.setTier).toHaveBeenCalledWith('cus_1', undefined, TIER_TX)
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
    ])(
      'fails, so Stripe sends the event again, when $what',
      async ({ error }) => {
        receiving(event('customer.subscription.updated', subscription('tasty')))
        stripe.subscriptions.list.mockRejectedValue(error)

        await expect(receiveEvent(PAYLOAD, SIGNATURE)).rejects.toBe(error)
        expect(repo.setTier).not.toHaveBeenCalled()
      },
    )

    it('forgets a customer Stripe deleted', async () => {
      receiving(event('customer.deleted', { id: 'cus_1', object: 'customer' }))

      await expect(receiveEvent(PAYLOAD, SIGNATURE)).resolves.toBeUndefined()
      expect(repo.forgetCustomer).toHaveBeenCalledWith('cus_1')
      expect(repo.setTier).not.toHaveBeenCalled()
    })

    it('leaves alone any other event Stripe sends', async () => {
      receiving(event('invoice.paid', { id: 'in_1', customer: 'cus_1' }))

      await expect(receiveEvent(PAYLOAD, SIGNATURE)).resolves.toBeUndefined()
      expect(stripe.subscriptions.list).not.toHaveBeenCalled()
      expect(repo.setTier).not.toHaveBeenCalled()
      expect(repo.forgetCustomer).not.toHaveBeenCalled()
    })
  })
})
