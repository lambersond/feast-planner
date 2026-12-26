/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { type SupportFailure, supportService } from '@/server/support'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/support', () => ({
  supportService: { startCheckout: jest.fn() },
}))

const service = jest.mocked(supportService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const CHECKOUT = { url: 'https://checkout.stripe.com/c/pay/cs_test_fake' }
const TIER = { kind: 'tier', tier: 'delicious', interval: 'year' }

// As the Account page sends it, from Feast Planner itself
const choose = (body: unknown, site = 'same-origin') =>
  POST(
    new NextRequest('http://localhost/api/account/support/checkout', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: { 'sec-fetch-site': site },
    }),
    {} as never,
  )

beforeEach(() => {
  signIn(7)
  service.startCheckout.mockResolvedValue(CHECKOUT)
})

describe('app/api/account/support/checkout', () => {
  describe('POST', () => {
    it.each([
      ['a tier, paid each year', TIER, TIER],
      ['a one-time payment', { kind: 'once' }, { kind: 'once' }],
      [
        'a one-time payment, ignoring a tier sent with it',
        { kind: 'once', tier: 'tasty', interval: 'month' },
        { kind: 'once' },
      ],
    ])(
      'gives Stripe’s Checkout page for %s, coming back to Feast Planner',
      async (_, body, choice) => {
        const response = await choose(body)

        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual(CHECKOUT)
        expect(service.startCheckout).toHaveBeenCalledWith(
          7,
          choice,
          'http://localhost',
        )
      },
    )

    it.each([
      ['without a kind', { tier: 'tasty', interval: 'month' }],
      ['of a kind there isn’t', { kind: 'monthly' }],
      ['of a tier there isn’t', { ...TIER, tier: 'gourmet' }],
      ['paid how often no tier is', { ...TIER, interval: 'week' }],
      ['of a tier without how often', { kind: 'tier', tier: 'tasty' }],
      ['that isn’t JSON', 'Delicious, each year'],
    ])('turns away a choice %s', async (_, body) => {
      const response = await choose(body)

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({
        error: 'INVALID_CHOICE',
        message: 'Choose a tier and how often to pay, or a one-time payment.',
      })
      expect(service.startCheckout).not.toHaveBeenCalled()
    })

    it.each<[SupportFailure, number]>([
      [
        {
          error: 'ALREADY_SUPPORTING',
          message:
            'You already support Feast Planner. To change your tier, choose Manage your support.',
        },
        409,
      ],
      [
        {
          error: 'NO_ACCOUNT',
          message:
            'Your account couldn’t be found. Sign in again, then try again.',
        },
        404,
      ],
      [
        {
          error: 'SUPPORT_UNAVAILABLE',
          message: 'Support isn’t available right now. Try again later.',
        },
        503,
      ],
    ])('says why it was turned away (%p)', async (failure, status) => {
      service.startCheckout.mockResolvedValue(failure)

      const response = await choose(TIER)

      expect(response.status).toBe(status)
      await expect(response.json()).resolves.toEqual(failure)
    })

    it.each(['cross-site', 'same-site', 'none'])(
      'turns away a choice from elsewhere (%s)',
      async site => {
        const response = await choose(TIER, site)

        expect(response.status).toBe(403)
        await expect(response.json()).resolves.toMatchObject({
          error: 'CROSS_SITE',
        })
        expect(service.startCheckout).not.toHaveBeenCalled()
      },
    )

    it('needs someone signed in', async () => {
      signIn()

      const response = await choose(TIER)

      expect(response.status).toBe(401)
      expect(service.startCheckout).not.toHaveBeenCalled()
    })
  })
})
