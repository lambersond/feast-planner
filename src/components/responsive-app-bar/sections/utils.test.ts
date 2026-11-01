import { badgeText, bellLabel } from './utils'

describe('components/responsive-app-bar/sections/utils', () => {
  it.each([
    [0, 'Notifications', '0'],
    [1, 'Notifications, 1 new', '1'],
    [9, 'Notifications, 9 new', '9'],
    // The badge has room for one digit; the bell's name says how many
    [10, 'Notifications, 10 new', '9+'],
  ])(
    'for %p new, names the bell %p, with %p on its badge',
    (count, label, badge) => {
      expect(bellLabel(count)).toBe(label)
      expect(badgeText(count)).toBe(badge)
    },
  )
})
