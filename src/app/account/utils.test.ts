import {
  addressWith,
  deviceValue,
  hiddenSettings,
  householdValue,
  installValue,
  knownTimeZones,
  recipeCounts,
  REMINDER_HOURS,
  reminderNote,
  reminderValue,
  settingIn,
  shownSetting,
  supportValue,
  timeZoneGroups,
  toSetting,
  visibleGroups,
} from './utils'
import { householdState } from '@/utils/household-fixtures'
import type { Household, HouseholdMember, Invitation } from '@/schemas/types'

const member = (userId: number): HouseholdMember => ({
  userId,
  name: `Member ${userId}`,
  image: '',
  owner: userId === 1,
  you: userId === 1,
  joinedAt: '2026-10-01T12:00:00.000Z',
})

const household = (members: number): Household => ({
  id: 3,
  name: 'The Testers',
  displayName: 'The Testers',
  members: Array.from({ length: members }, (_, index) => member(index + 1)),
  invites: [],
  youOwn: true,
  full: false,
})

const invitations = (count: number): Invitation[] =>
  Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    from: 'Jo',
    household: '',
    expiresAt: '2026-11-01T12:00:00.000Z',
  }))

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

  describe('settingIn', () => {
    it.each([
      ['?open=reminder', 'reminder'],
      ['?from=mail&open=support', 'support'],
      ['?open=privacy', undefined],
      ['?open=constructor', undefined],
      ['', undefined],
    ])('reads the setting %s opens: %s', (search, key) => {
      expect(settingIn(search)).toBe(key)
    })
  })

  describe('addressWith', () => {
    it('opens a setting, keeping the rest of the address', () => {
      expect(
        addressWith('https://feast.test/account?from=mail#top', 'device'),
      ).toBe('/account?from=mail&open=device#top')
    })

    it('takes the setting out, keeping the rest of the address', () => {
      expect(
        addressWith('https://feast.test/account?open=save&from=mail#top'),
      ).toBe('/account?from=mail#top')
      expect(addressWith('https://feast.test/account?open=save')).toBe(
        '/account',
      )
    })
  })

  describe('hiddenSettings', () => {
    it.each([
      [true, true, []],
      [false, true, ['device']],
      [true, false, ['support']],
      [false, false, ['device', 'support']],
    ])(
      'with notifications %s and support %s, leaves out %j',
      (push, support, hidden) => {
        expect(hiddenSettings({ push, support })).toEqual(hidden)
      },
    )
  })

  describe('shownSetting', () => {
    it.each([
      ['reminder', [], 'reminder'],
      ['device', ['device'], undefined],
      ['support', ['device'], 'support'],
      [undefined, [], undefined],
    ] as const)('shows %s, leaving out %j, as %s', (open, hidden, shown) => {
      expect(shownSetting(open, hidden)).toBe(shown)
    })
  })

  describe('visibleGroups', () => {
    it('keeps each group, in order, without the settings left out', () => {
      expect(
        visibleGroups(['device', 'support']).map(({ name, keys }) => [
          name,
          keys,
        ]),
      ).toEqual([
        ['Household', ['household']],
        ['Notifications', ['reminder']],
        ['This device', ['install', 'save']],
        ['More', []],
      ])
    })
  })

  describe('householdValue', () => {
    const ready = (state: Parameters<typeof householdState>[0]) =>
      ({ status: 'ready', state: householdState(state) }) as const

    it.each([
      [
        'the household and how many are in it',
        ready({ household: household(1) }),
        { value: 'The Testers', detail: '1 person' },
      ],
      [
        'the household and how many are in it',
        ready({ household: household(3) }),
        { value: 'The Testers', detail: '3 people' },
      ],
      [
        'the invitations to someone in none',
        ready({ invitations: invitations(1) }),
        { value: '1 invitation' },
      ],
      [
        'the invitations to someone in none',
        ready({ invitations: invitations(2) }),
        { value: '2 invitations' },
      ],
      ['none for someone in none', ready({}), { value: 'None' }],
      ['nothing while it loads', { status: 'loading' } as const, undefined],
      [
        'nothing when it couldn’t load',
        { status: 'error', message: 'Down' } as const,
        undefined,
      ],
    ])('says %s (%#)', (_says, loaded, value) => {
      expect(householdValue(loaded)).toEqual(value)
    })
  })

  describe('reminderValue', () => {
    it('says it’s on at its hour, or off, and nothing until it’s loaded', () => {
      const when = { hour: 20, timeZone: 'America/Chicago' }

      expect(reminderValue({ on: true, ...when })).toEqual({
        value: 'On · 8 PM',
      })
      expect(reminderValue({ on: false, ...when })).toEqual({ value: 'Off' })
      expect(reminderValue()).toBeUndefined()
    })
  })

  describe('deviceValue', () => {
    it.each([
      ['on', 'On'],
      ['off', 'Off'],
      ['add-to-home-screen', 'Off'],
      ['blocked', 'Blocked'],
      ['unsupported', 'Not available'],
    ] as const)('says notifications that are %s as %s', (state, value) => {
      expect(deviceValue(state)).toEqual({ value })
    })

    it('says nothing while it’s worked out', () => {
      expect(deviceValue('checking')).toBeUndefined()
    })
  })

  describe('installValue', () => {
    it.each([
      ['installed-here', { value: 'Installed' }],
      ['just-installed', { value: 'Installed' }],
      ['can-prompt', { value: 'Not installed' }],
      ['ios', undefined],
      ['manual', undefined],
    ] as const)('says %s as %j', (state, value) => {
      expect(installValue(state)).toEqual(value)
    })
  })

  describe('supportValue', () => {
    it('names a supporter’s tier, and nothing for anyone else', () => {
      expect(supportValue({ available: true, tier: 'chefs-kiss' })).toEqual({
        value: 'Chef’s kiss',
      })
      expect(supportValue({ available: true })).toBeUndefined()
      expect(supportValue()).toBeUndefined()
    })
  })

  describe('recipeCounts', () => {
    it.each([
      [1, 0, '1 recipe created · 0 saved'],
      [14, 32, '14 recipes created · 32 saved'],
    ])(
      'counts %i made and %i saved as %s',
      (createdRecipes, savedRecipes, counts) => {
        expect(
          recipeCounts({
            name: 'Sam',
            image: '',
            createdRecipes,
            savedRecipes,
          }),
        ).toBe(counts)
      },
    )
  })
})
