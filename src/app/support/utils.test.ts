import {
  actionKey,
  failureOf,
  perLabel,
  priceLabel,
  returnFrom,
  supportLabel,
  tierNote,
  tierPrice,
  viewerOf,
} from './utils'
import { SUPPORT_PRICES, SUPPORT_TIERS } from '@/constants/support'

describe('app/support/utils', () => {
  describe('tierPrice, perLabel and priceLabel', () => {
    it.each([
      ['tasty', 'month', '$3', 'a month', '$3 a month'],
      ['delicious', 'year', '$50', 'a year', '$50 a year'],
    ] as const)(
      'says %s’s price each %s',
      (tier, interval, amount, per, label) => {
        expect(tierPrice(tier, interval)).toBe(amount)
        expect(perLabel(interval)).toBe(per)
        expect(priceLabel(tier, interval)).toBe(label)
      },
    )

    // So the Yearly tab's "2 months free" stays true
    it.each(SUPPORT_TIERS)('prices %s each year at 10 months’ worth', tier => {
      expect(SUPPORT_PRICES[tier].year).toBe(SUPPORT_PRICES[tier].month * 10)
    })
  })

  describe('supportLabel', () => {
    it.each([
      ['delicious', 'month', 'Support at Delicious · $5 a month'],
      ['chefs-kiss', 'year', 'Support at Chef’s kiss · $80 a year'],
    ] as const)('names the button for %s each %s', (tier, interval, label) => {
      expect(supportLabel(tier, interval)).toBe(label)
    })
  })

  describe('actionKey', () => {
    it.each([
      {
        choice: { kind: 'tier', tier: 'tasty', interval: 'month' },
        key: 'tasty-month',
      },
      { choice: { kind: 'once' }, key: 'once' },
    ] as const)('names what’s opening at Stripe $key', ({ choice, key }) => {
      expect(actionKey(choice)).toBe(key)
    })
  })

  describe('failureOf', () => {
    const failure = { key: 'once', message: 'Stripe couldn’t be opened.' }

    it('says why what the key opened couldn’t be, and nothing for another', () => {
      expect(failureOf(failure, 'once')).toBe('Stripe couldn’t be opened.')
      expect(failureOf(failure, 'portal')).toBeUndefined()
      expect(failureOf(undefined, 'once')).toBeUndefined()
    })
  })

  describe('viewerOf', () => {
    it.each([
      ['signed out', 'unauthenticated', undefined, undefined, 'signed-out'],
      ['loading', 'loading', undefined, undefined, 'loading'],
      ['loading', 'authenticated', undefined, undefined, 'loading'],
      [
        'signed in',
        'authenticated',
        { available: true },
        undefined,
        'signed-in',
      ],
      ['signed in', 'authenticated', undefined, 'Couldn’t load', 'signed-in'],
      [
        'a supporter',
        'authenticated',
        { available: true, tier: 'tasty' },
        undefined,
        'supporter',
      ],
      [
        'unavailable',
        'authenticated',
        { available: false },
        undefined,
        'unavailable',
      ],
    ] as const)(
      'takes them for %s when the session is %s, with %j and the error %s',
      (_, status, support, loadError, viewer) => {
        expect(viewerOf(status, support, loadError)).toBe(viewer)
      },
    )
  })

  describe('tierNote', () => {
    const moment = 'Your tier will show here in a moment.'
    const refresh =
      'Your tier can take a few minutes to show here. Refresh the page to see it.'

    it.each([
      ['nothing', 'hasn’t loaded', undefined, false, undefined],
      ['nothing', 'isn’t available', { available: false }, true, undefined],
      [
        'nothing',
        'is at a tier',
        { available: true, tier: 'tasty' },
        true,
        undefined,
      ],
      [
        'it’s coming',
        'has none while it’s looked for',
        { available: true },
        true,
        moment,
      ],
      [
        'to refresh',
        'has none once it’s no longer looked for',
        { available: true },
        false,
        refresh,
      ],
    ] as const)(
      'says %s of a new tier when their support %s',
      (_says, _when, support, checking, note) => {
        expect(tierNote(support, checking)).toBe(note)
      },
    )
  })

  describe('returnFrom', () => {
    it.each([
      [
        'subscribed',
        'https://feast.test/support?support=subscribed',
        'https://feast.test/support',
      ],
      [
        'paid',
        'https://feast.test/support?from=mail&support=paid&tab=2#top',
        'https://feast.test/support?from=mail&tab=2#top',
      ],
    ] as const)(
      'reads how they came back, %s, taking that alone out of %s',
      (from, href, cleaned) => {
        expect(returnFrom(href)).toEqual({ from, href: cleaned })
      },
    )

    // Going back from Checkout without paying says nothing, as before it
    // said "back"
    it.each([
      'https://feast.test/support',
      'https://feast.test/support?support=back',
      'https://feast.test/support?support=thanks',
    ])('gives nothing for %s, which doesn’t say', href => {
      expect(returnFrom(href)).toBeUndefined()
    })
  })
})
