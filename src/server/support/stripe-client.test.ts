/** @jest-environment node */
import { stripeClient, supportConfigured } from './stripe-client'

jest.mock('server-only', () => ({}))

afterEach(() => {
  delete process.env.STRIPE_SECRET_KEY
  delete process.env.STRIPE_WEBHOOK_SECRET
})

describe('server/support/stripe-client', () => {
  it.each([
    { key: 'sk_test_fake', secret: 'whsec_test_fake', configured: true },
    { key: 'sk_test_fake', secret: undefined, configured: false },
    { key: undefined, secret: 'whsec_test_fake', configured: false },
    { key: '  ', secret: 'whsec_test_fake', configured: false },
    { key: 'sk_test_fake', secret: ' ', configured: false },
  ])(
    'offers support only once both of Stripe’s secrets are set: key $key, webhook secret $secret',
    ({ key, secret, configured }) => {
      if (key !== undefined) process.env.STRIPE_SECRET_KEY = key
      if (secret !== undefined) process.env.STRIPE_WEBHOOK_SECRET = secret

      expect(supportConfigured()).toBe(configured)
      expect(stripeClient() !== undefined).toBe(configured)
    },
  )
})
