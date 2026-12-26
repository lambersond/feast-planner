// Makes what Feast Planner sells at Stripe: a product for each support tier,
// with a monthly and a yearly price, the pay-what-you-want price, and the
// Customer Portal's settings. Run it once for the sandbox and once for
// production, with that account's secret key, which never goes in a file:
//
//   STRIPE_SECRET_KEY=sk_... node scripts/stripe-catalog.mjs
//
// It only makes what's missing, so it's safe to run again. It never changes
// a price, which Stripe doesn't allow. To change one: archive it in Stripe's
// Dashboard, change it below and in src/constants/support.ts, and run this.
// The new price takes the old one's lookup key; people who pay the old one
// keep paying it, at the same tier.
import Stripe from 'stripe'

const SITE_URL = 'https://www.feastplanner.app'

// Marks the portal settings this makes, so the app opens the portal with them
const PORTAL_MARK = { feastPlanner: 'support' }

/**
 * What Feast Planner sells, with each price's lookup key and amount in
 * cents. The app has the same in src/constants/support.ts and
 * src/server/support/constants.ts, and stripe-catalog.test.ts checks they
 * agree.
 */
export const CATALOG = [
  {
    product: 'support_tasty',
    name: 'Tasty',
    prices: [
      { key: 'tasty_monthly', amount: 300, interval: 'month' },
      { key: 'tasty_yearly', amount: 3000, interval: 'year' },
    ],
  },
  {
    product: 'support_delicious',
    name: 'Delicious',
    prices: [
      { key: 'delicious_monthly', amount: 500, interval: 'month' },
      { key: 'delicious_yearly', amount: 5000, interval: 'year' },
    ],
  },
  {
    product: 'support_chefs_kiss',
    name: 'Chef’s kiss',
    prices: [
      { key: 'chefs_kiss_monthly', amount: 800, interval: 'month' },
      { key: 'chefs_kiss_yearly', amount: 8000, interval: 'year' },
    ],
  },
  {
    product: 'support_once',
    name: 'Pay what you want',
    prices: [
      {
        key: 'support_once',
        custom: { minimum: 300, preset: 1000, maximum: 50_000 },
      },
    ],
  },
]

const TIERS = CATALOG.filter(({ prices }) => prices.some(p => p.interval))

/**
 * The product's description, as Checkout and the portal show it.
 *
 * @param {(typeof CATALOG)[number]} item
 */
function descriptionOf(item) {
  return item.product === 'support_once'
    ? 'A one-time payment to support Feast Planner.'
    : 'Support Feast Planner. Nothing in it is locked behind payment.'
}

/**
 * What Stripe is asked to make for a price.
 *
 * @param {string} product
 * @param {(typeof CATALOG)[number]['prices'][number]} price
 */
export function priceParams(product, price) {
  /* eslint-disable camelcase -- Stripe's names for them */
  const made = {
    product,
    currency: 'usd',
    lookup_key: price.key,
    // From the price archived to change it, which keeps it otherwise
    transfer_lookup_key: true,
  }
  if (price.custom) {
    return { ...made, custom_unit_amount: { enabled: true, ...price.custom } }
  }
  return {
    ...made,
    unit_amount: price.amount,
    recurring: { interval: price.interval },
  }
  /* eslint-enable camelcase */
}

/**
 * Whether a price at Stripe is the one the catalog says.
 *
 * @param {import('stripe').Stripe.Price} made
 * @param {(typeof CATALOG)[number]['prices'][number]} price
 */
function matches(made, price) {
  if (price.custom) {
    const custom = made.custom_unit_amount
    return (
      custom?.minimum === price.custom.minimum &&
      custom.preset === price.custom.preset &&
      custom.maximum === price.custom.maximum
    )
  }
  return (
    made.unit_amount === price.amount &&
    made.recurring?.interval === price.interval
  )
}

/**
 * The Customer Portal's settings: switch tier or how often, cancel at the
 * end of what's paid for, change card, email or name, and see invoices.
 *
 * @param {Map<string, string>} priceIds Each price's id, by lookup key.
 */
export function portalParams(priceIds) {
  /* eslint-disable camelcase -- Stripe's names for them */
  return {
    business_profile: {
      headline: 'Manage your support for Feast Planner',
      privacy_policy_url: `${SITE_URL}/privacy`,
    },
    default_return_url: `${SITE_URL}/account`,
    features: {
      subscription_update: {
        enabled: true,
        default_allowed_updates: ['price'],
        proration_behavior: 'create_prorations',
        products: TIERS.map(({ product, prices }) => ({
          product,
          prices: prices.map(({ key }) => priceIds.get(key)),
        })),
      },
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ['email', 'name'] },
      invoice_history: { enabled: true },
    },
    metadata: PORTAL_MARK,
  }
  /* eslint-enable camelcase */
}

/**
 * Makes each product the catalog has that Stripe doesn't.
 *
 * @param {Stripe} stripe
 * @param {(line: string) => void} say
 */
async function makeProducts(stripe, say) {
  for (const item of CATALOG) {
    try {
      await stripe.products.retrieve(item.product)
      say(`Product ${item.product} is there`)
    } catch (error) {
      if (error?.code !== 'resource_missing') throw error
      await stripe.products.create({
        id: item.product,
        name: item.name,
        description: descriptionOf(item),
      })
      say(`Made product ${item.product}`)
    }
  }
}

/**
 * Makes each price the catalog has that Stripe doesn't, and says which
 * differ from it. Gives every price's id, by lookup key.
 *
 * @param {Stripe} stripe
 * @param {(line: string) => void} say
 */
async function makePrices(stripe, say) {
  const wanted = CATALOG.flatMap(({ product, prices }) =>
    prices.map(price => ({ product, price })),
  )
  const { data } = await stripe.prices.list({
    // eslint-disable-next-line camelcase -- Stripe's name for it
    lookup_keys: wanted.map(({ price }) => price.key),
    active: true,
    limit: 100,
  })
  const made = new Map(data.map(price => [price.lookup_key, price]))
  const ids = new Map()
  for (const { product, price } of wanted) {
    const there = made.get(price.key)
    if (there && !matches(there, price)) {
      say(
        `Price ${price.key} differs from the catalog: archive it in Stripe’s Dashboard, then run this again`,
      )
    }
    if (there) {
      ids.set(price.key, there.id)
      continue
    }
    const { id } = await stripe.prices.create(priceParams(product, price))
    ids.set(price.key, id)
    say(`Made price ${price.key}`)
  }
  return ids
}

/**
 * Makes the Customer Portal's settings, or brings them up to date.
 *
 * @param {Stripe} stripe
 * @param {Map<string, string>} priceIds
 * @param {(line: string) => void} say
 */
async function makePortal(stripe, priceIds, say) {
  const settings = portalParams(priceIds)
  const { data } = await stripe.billingPortal.configurations.list({
    active: true,
    limit: 100,
  })
  const there = data.find(
    ({ metadata }) => metadata?.feastPlanner === PORTAL_MARK.feastPlanner,
  )
  if (there) {
    await stripe.billingPortal.configurations.update(there.id, settings)
    say('Brought the portal settings up to date')
  } else {
    await stripe.billingPortal.configurations.create(settings)
    say('Made the portal settings')
  }
}

/**
 * Makes the whole catalog at Stripe: what's missing, and the portal.
 *
 * @param {Stripe} stripe
 * @param {(line: string) => void} say
 */
export async function makeCatalog(stripe, say) {
  await makeProducts(stripe, say)
  const priceIds = await makePrices(stripe, say)
  await makePortal(stripe, priceIds, say)
}

async function main() {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  if (!key) {
    throw new Error(
      'Set STRIPE_SECRET_KEY to the secret key of the Stripe account to set up',
    )
  }
  const where = key.includes('_test_') ? 'the sandbox' : 'production'
  console.warn(`Setting up Stripe for ${where}:`)
  await makeCatalog(new Stripe(key), line => console.warn(`  ${line}`))
  console.warn('Done.')
}

if (process.argv[1]?.endsWith('stripe-catalog.mjs')) {
  // Jest loads this file as CommonJS for its test, which can't wait at the top
  // eslint-disable-next-line unicorn/prefer-top-level-await -- as above
  main().catch(error => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
