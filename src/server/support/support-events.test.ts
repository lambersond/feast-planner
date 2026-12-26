/** @jest-environment node */
import Stripe from 'stripe'
import { stripeClient, webhookSecret } from './stripe-client'
import { receiveEvent } from './support-events'
import * as repository from './support-repository'
import { syncTier } from './tier-sync'

jest.mock('server-only', () => ({}))
jest.mock('./support-repository', () => ({
  forgetCustomer: jest.fn(),
}))
jest.mock('./stripe-client', () => ({
  stripeClient: jest.fn(),
  webhookSecret: jest.fn(),
}))
jest.mock('./tier-sync', () => ({ syncTier: jest.fn() }))

const repo = jest.mocked(repository)
const client = jest.mocked(stripeClient)
const secret = jest.mocked(webhookSecret)
const sync = jest.mocked(syncTier)

const SECRET = 'whsec_test_secret'
const PAYLOAD = '{"id":"evt_test_1"}'
const SIGNATURE = 't=1767225600,v1=fake_signature'

// A customer's subscription, as Stripe gives it, with only what's read of it
const subscription = (customer: string | { id: string } = 'cus_1') => ({
  id: 'sub_1',
  customer,
})

// An event Stripe signed, with only what's read of it
const event = (type: string, object: object) =>
  ({ id: 'evt_test_1', type, data: { object } }) as unknown as Stripe.Event

// Stripe, with only what reading its events uses of it
function fakeStripe() {
  return { webhooks: { constructEventAsync: jest.fn() } }
}

let stripe: ReturnType<typeof fakeStripe>

const receiving = (received: Stripe.Event) =>
  stripe.webhooks.constructEventAsync.mockResolvedValue(received)

beforeEach(() => {
  stripe = fakeStripe()
  client.mockReturnValue(stripe as unknown as Stripe)
  secret.mockReturnValue(SECRET)
  sync.mockResolvedValue(undefined as never)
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
      expect(sync).not.toHaveBeenCalled()
      expect(repo.forgetCustomer).not.toHaveBeenCalled()
    })

    it.each([
      'customer.subscription.created',
      'customer.subscription.updated',
      'customer.subscription.deleted',
    ])('syncs the customer’s tier with Stripe on %s', async type => {
      receiving(event(type, subscription()))

      await expect(receiveEvent(PAYLOAD, SIGNATURE)).resolves.toBeUndefined()
      expect(stripe.webhooks.constructEventAsync).toHaveBeenCalledWith(
        PAYLOAD,
        SIGNATURE,
        SECRET,
      )
      expect(sync).toHaveBeenCalledWith(stripe, 'cus_1')
    })

    it('reads the customer’s id when the event gives the whole customer', async () => {
      receiving(
        event('customer.subscription.created', subscription({ id: 'cus_1' })),
      )

      await receiveEvent(PAYLOAD, SIGNATURE)

      expect(sync).toHaveBeenCalledWith(stripe, 'cus_1')
    })

    it('fails, so Stripe sends the event again, when the tier can’t be synced', async () => {
      const error = new Stripe.errors.StripeConnectionError({
        message: 'Request timed out',
      })
      receiving(event('customer.subscription.updated', subscription()))
      sync.mockRejectedValue(error)

      await expect(receiveEvent(PAYLOAD, SIGNATURE)).rejects.toBe(error)
    })

    it('forgets a customer Stripe deleted', async () => {
      receiving(event('customer.deleted', { id: 'cus_1', object: 'customer' }))

      await expect(receiveEvent(PAYLOAD, SIGNATURE)).resolves.toBeUndefined()
      expect(repo.forgetCustomer).toHaveBeenCalledWith('cus_1')
      expect(sync).not.toHaveBeenCalled()
    })

    it('leaves alone any other event Stripe sends', async () => {
      receiving(event('invoice.paid', { id: 'in_1', customer: 'cus_1' }))

      await expect(receiveEvent(PAYLOAD, SIGNATURE)).resolves.toBeUndefined()
      expect(sync).not.toHaveBeenCalled()
      expect(repo.forgetCustomer).not.toHaveBeenCalled()
    })
  })
})
