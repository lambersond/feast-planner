/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { type SupportFailure, supportEvents } from '@/server/support'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/support', () => ({
  supportEvents: { receiveEvent: jest.fn() },
}))

const events = jest.mocked(supportEvents)

// Spaced and ordered as Stripe sent it, which its signature is of
const EVENT =
  '{\n  "id": "evt_test_fake",\n  "object": "event",\n  "type": "customer.subscription.updated"\n}'
const SIGNATURE = 't=1766750400,v1=not-a-real-signature'

// As Stripe sends it: with no cookies, and from no browser
const deliver = (signature?: string) =>
  POST(
    new NextRequest('http://localhost/api/stripe/webhook', {
      method: 'POST',
      body: EVENT,
      headers: {
        'content-type': 'application/json',
        ...(signature && { 'stripe-signature': signature }),
      },
    }),
  )

describe('app/api/stripe/webhook', () => {
  describe('POST', () => {
    // Stripe signs in as no one, so it isn't asked who's signed in
    it('records the event with its body exactly as sent and its signature', async () => {
      const response = await deliver(SIGNATURE)

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({ received: true })
      expect(events.receiveEvent).toHaveBeenCalledWith(EVENT, SIGNATURE)
      expect(getToken).not.toHaveBeenCalled()
    })

    it('passes on that an event came without a signature', async () => {
      await deliver()

      // eslint-disable-next-line unicorn/no-null -- what Headers gives for one not sent
      expect(events.receiveEvent).toHaveBeenCalledWith(EVENT, null)
    })

    it.each<[SupportFailure, number]>([
      [
        {
          error: 'BAD_SIGNATURE',
          message: 'This event isn’t signed by Stripe.',
        },
        400,
      ],
      [
        {
          error: 'SUPPORT_UNAVAILABLE',
          message: 'Stripe’s events can’t be read until its keys are set.',
        },
        503,
      ],
    ])(
      'says why it couldn’t record the event, so Stripe sends it again (%p)',
      async (failure, status) => {
        events.receiveEvent.mockResolvedValueOnce(failure)

        const response = await deliver(SIGNATURE)

        expect(response.status).toBe(status)
        await expect(response.json()).resolves.toEqual(failure)
      },
    )
  })
})
