/** @jest-environment node */
import { Prisma, type PrismaClient } from '@prisma/client'
import { mockDeep, mockReset } from 'jest-mock-extended'
import { NextRequest } from 'next/server'
import Stripe from 'stripe'
import { POST } from '@/app/api/stripe/webhook/route'
import prismaClient from '@/lib/prisma'
import { stripeClient } from '@/server/support/stripe-client'

jest.mock('server-only', () => ({}))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const SECRET = 'whsec_test_secret'
const CUSTOMER = 'cus_TestAlex7'
// 26 December 2026, when Alex moved up from Tasty to Delicious
const CHANGED = 1_798_286_400

/* eslint-disable camelcase -- Stripe's names for them */
// Alex's subscription, as Stripe sends it, but for the fields it leaves
// empty
const DELICIOUS = {
  id: 'sub_TestAlex7',
  object: 'subscription',
  customer: CUSTOMER,
  status: 'active',
  currency: 'usd',
  cancel_at_period_end: false,
  collection_method: 'charge_automatically',
  created: CHANGED - 86_400,
  start_date: CHANGED - 86_400,
  livemode: false,
  metadata: {},
  items: {
    object: 'list',
    data: [
      {
        id: 'si_TestAlex7',
        object: 'subscription_item',
        quantity: 1,
        current_period_start: CHANGED,
        current_period_end: CHANGED + 31 * 86_400,
        price: {
          id: 'price_TestDeliciousMonthly',
          object: 'price',
          product: 'support_delicious',
          lookup_key: 'delicious_monthly',
          currency: 'usd',
          unit_amount: 500,
          recurring: { interval: 'month', interval_count: 1 },
          type: 'recurring',
        },
      },
    ],
    has_more: false,
    url: '/v1/subscription_items?subscription=sub_TestAlex7',
  },
}

// A snapshot event, as Stripe sends it to the webhook
const event = (type: string, object: object, previous?: object) => ({
  id: `evt_Test${type.replaceAll('.', '_')}`,
  object: 'event',
  api_version: '2026-12-16.endive',
  created: CHANGED,
  livemode: false,
  pending_webhooks: 1,
  request: { id: 'req_TestAlex7' },
  type,
  data: { object, ...(previous && { previous_attributes: previous }) },
})

const UPGRADED = event('customer.subscription.updated', DELICIOUS, {
  items: {
    object: 'list',
    data: [
      {
        ...DELICIOUS.items.data[0],
        price: {
          ...DELICIOUS.items.data[0].price,
          id: 'price_TestTastyMonthly',
          product: 'support_tasty',
          lookup_key: 'tasty_monthly',
          unit_amount: 300,
        },
      },
    ],
  },
})

// Stripe's answer when asked for the customer's subscriptions
const listOf = (data: object[]) =>
  ({
    object: 'list',
    data,
    has_more: false,
    url: '/v1/subscriptions',
  }) as never
/* eslint-enable camelcase */

// The one call to Stripe's API that receiving these events makes, answered
// here instead
const listSubscriptions = () =>
  jest.spyOn(stripeClient()!.subscriptions, 'list')
let list: ReturnType<typeof listSubscriptions>

const post = (body: string, signature: string) =>
  POST(
    new NextRequest('http://localhost/api/stripe/webhook', {
      method: 'POST',
      body,
      headers: { 'stripe-signature': signature },
    }),
  )

const sign = (payload: string) =>
  Stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: SECRET })

// Sends the event to the webhook, signed as Stripe signs it
async function deliver(sent: object) {
  const payload = JSON.stringify(sent)
  return post(payload, await sign(payload))
}

// The SQL a write ran, with ? for each value, and the values, with the
// pieces of SQL in it written out
function ranSql(call = 0) {
  const [strings, ...values] = prisma.$executeRaw.mock.calls[call] as [
    TemplateStringsArray,
    ...unknown[],
  ]
  const query = Prisma.sql(strings, ...values)
  return {
    sql: query.sql.replaceAll(/\s+/g, ' ').trim(),
    values: query.values,
  }
}

beforeEach(() => {
  mockReset(prisma)
  // Set before Stripe's client is first made, which keeps the key it's
  // made with
  process.env.STRIPE_SECRET_KEY = 'sk_test_fake'
  process.env.STRIPE_WEBHOOK_SECRET = SECRET
  // The customer has no subscriptions, unless a test says otherwise
  list = listSubscriptions().mockResolvedValue(listOf([]))
})

afterEach(() => {
  delete process.env.STRIPE_SECRET_KEY
  delete process.env.STRIPE_WEBHOOK_SECRET
})

describe('support, from the events Stripe sends the webhook', () => {
  it('records the tier Stripe lists for the customer now when their subscription changes', async () => {
    list.mockResolvedValue(listOf([DELICIOUS]))

    const response = await deliver(UPGRADED)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ received: true })
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ customer: CUSTOMER }),
    )
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1)
    expect(ranSql()).toEqual({
      sql: 'UPDATE "User" SET "supportTier" = ?::"SupportTier" WHERE "stripeCustomerId" = ?',
      values: ['DELICIOUS', CUSTOMER],
    })
  })

  it('empties the tier when the subscription ends and Stripe lists none for the customer', async () => {
    const ended = event('customer.subscription.deleted', {
      ...DELICIOUS,
      status: 'canceled',
      // eslint-disable-next-line camelcase -- Stripe's names for them
      ended_at: CHANGED,
    })

    const response = await deliver(ended)

    expect(response.status).toBe(200)
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1)
    expect(ranSql()).toEqual({
      sql: 'UPDATE "User" SET "supportTier" = NULL WHERE "stripeCustomerId" = ?',
      values: [CUSTOMER],
    })
  })

  it('forgets a deleted customer and their tier, without asking Stripe', async () => {
    const deleted = event('customer.deleted', {
      id: CUSTOMER,
      object: 'customer',
      email: 'alex@example.com',
      created: CHANGED - 86_400,
      livemode: false,
      metadata: {},
    })

    const response = await deliver(deleted)

    expect(response.status).toBe(200)
    expect(list).not.toHaveBeenCalled()
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1)
    expect(ranSql()).toEqual({
      sql: 'UPDATE "User" SET "stripeCustomerId" = NULL, "supportTier" = NULL WHERE "stripeCustomerId" = ?',
      values: [CUSTOMER],
    })
  })

  it('refuses an event changed after Stripe signed it, asking Stripe nothing and writing nothing', async () => {
    const payload = JSON.stringify(UPGRADED)
    const signature = await sign(payload)

    // Someone else's customer, put in to give them Alex's tier
    const response = await post(
      payload.replaceAll(CUSTOMER, 'cus_TestSomeoneElse'),
      signature,
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: 'BAD_SIGNATURE',
    })
    expect(list).not.toHaveBeenCalled()
    expect(prisma.$executeRaw).not.toHaveBeenCalled()
  })
})
