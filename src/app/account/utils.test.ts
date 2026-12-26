import {
  actionKey,
  knownTimeZones,
  priceLabel,
  REMINDER_HOURS,
  reminderNote,
  returnFrom,
  tierNote,
  timeZoneGroups,
  toSetting,
} from './utils'

describe('app/account/utils', () => {
  describe('REMINDER_HOURS', () => {
    it('offers every hour of the day, as a clock says it, from midnight', () => {
      expect(REMINDER_HOURS).toHaveLength(24)
      expect(REMINDER_HOURS.slice(0, 2)).toEqual([
        { value: 0, label: '12 AM' },
        { value: 1, label: '1 AM' },
      ])
      expect(REMINDER_HOURS[7]).toEqual({ value: 7, label: '7 AM' })
      expect(REMINDER_HOURS[12]).toEqual({ value: 12, label: '12 PM' })
      expect(REMINDER_HOURS[23]).toEqual({ value: 23, label: '11 PM' })
    })
  })

  describe('knownTimeZones', () => {
    it('adds the zones it’s given to the browser’s, once each', () => {
      const zones = knownTimeZones(['America/Chicago', 'UTC'])

      expect(zones).toContain('Europe/London')
      expect(zones).toContain('UTC')
      expect(zones.filter(zone => zone === 'America/Chicago')).toHaveLength(1)
    })
  })

  describe('timeZoneGroups', () => {
    it('groups zones by their part of the world, A to Z, each by its place', () => {
      expect(
        timeZoneGroups([
          'Europe/London',
          'America/New_York',
          'UTC',
          'America/Argentina/Buenos_Aires',
          'America/Chicago',
        ]),
      ).toEqual([
        {
          region: 'America',
          zones: [
            {
              value: 'America/Argentina/Buenos_Aires',
              label: 'Buenos Aires, Argentina',
            },
            { value: 'America/Chicago', label: 'Chicago' },
            { value: 'America/New_York', label: 'New York' },
          ],
        },
        {
          region: 'Europe',
          zones: [{ value: 'Europe/London', label: 'London' }],
        },
        { region: 'Other', zones: [{ value: 'UTC', label: 'UTC' }] },
      ])
    })
  })

  describe('toSetting', () => {
    it('saves when it comes only while it’s on', () => {
      const shown = { hour: 7, timeZone: 'America/Chicago' }

      expect(toSetting({ on: true, ...shown })).toEqual({ on: true, ...shown })
      expect(toSetting({ on: false, ...shown })).toEqual({ on: false })
    })
  })

  describe('reminderNote', () => {
    it.each([
      ['on', undefined],
      ['checking', undefined],
      [
        'off',
        'Notifications aren’t on for this device, so the reminder won’t come here.',
      ],
      [
        'blocked',
        'Notifications aren’t on for this device, so the reminder won’t come here.',
      ],
      [
        'unavailable',
        'Notifications aren’t available right now, so the reminder can’t be sent.',
      ],
    ] as const)(
      'says why the reminder won’t come here when notifications are %s',
      (push, note) => {
        expect(reminderNote(push)).toBe(note)
      },
    )
  })

  describe('priceLabel', () => {
    it.each([
      ['tasty', 'month', '$3 a month'],
      ['delicious', 'year', '$50 a year'],
    ] as const)('says %s’s price each %s as %s', (tier, interval, label) => {
      expect(priceLabel(tier, interval)).toBe(label)
    })
  })

  describe('actionKey', () => {
    it.each([
      {
        action: { kind: 'tier', tier: 'tasty', interval: 'month' },
        key: 'tasty-month',
      },
      { action: { kind: 'once' }, key: 'once' },
      { action: 'portal', key: 'portal' },
    ] as const)('names what’s opening at Stripe $key', ({ action, key }) => {
      expect(actionKey(action)).toBe(key)
    })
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
        'https://feast.test/account?support=subscribed',
        'https://feast.test/account',
      ],
      [
        'paid',
        'https://feast.test/account?from=mail&support=paid&tab=2#top',
        'https://feast.test/account?from=mail&tab=2#top',
      ],
      [
        'back',
        'https://feast.test/account?support=back#support',
        'https://feast.test/account#support',
      ],
    ] as const)(
      'reads how they came back, %s, taking that alone out of %s',
      (from, href, cleaned) => {
        expect(returnFrom(href)).toEqual({ from, href: cleaned })
      },
    )

    it.each([
      'https://feast.test/account',
      'https://feast.test/account?support=thanks',
    ])('gives nothing for %s, which doesn’t say', href => {
      expect(returnFrom(href)).toBeUndefined()
    })
  })
})
