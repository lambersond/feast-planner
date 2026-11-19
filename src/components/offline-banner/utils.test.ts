import { bannerMessage } from './utils'

const NOW = new Date(2026, 10, 19, 17, 0)
const TODAY_AT = new Date(2026, 10, 19, 15, 42).getTime()
const EARLIER_DAY_AT = new Date(2026, 10, 17, 9, 5).getTime()

const said = (state: Partial<Parameters<typeof bannerMessage>[0]>) =>
  bannerMessage({ offline: false, waiting: 0, now: NOW, ...state })

describe('components/offline-banner/utils', () => {
  it.each([
    [
      'what shows, offline',
      { offline: true },
      'You’re offline. Showing what was saved on this device.',
    ],
    [
      'the time the list shown was saved today',
      { offline: true, listSavedAt: TODAY_AT },
      /^You’re offline\. Showing your list as of 3:42\sPM\.$/,
    ],
    [
      'the day too, when it was saved another day',
      { offline: true, listSavedAt: EARLIER_DAY_AT },
      /^You’re offline\. Showing your list as of Nov 17, 9:05\sAM\.$/,
    ],
    [
      'how many changes are waiting, offline',
      { offline: true, waiting: 2 },
      'You’re offline. Showing what was saved on this device. 2 changes waiting to sync.',
    ],
    ['one change waiting, online', { waiting: 1 }, '1 change waiting to sync.'],
    ['they were all sent', { justSent: { dropped: 0 } }, 'All changes synced.'],
    [
      'how many couldn’t be applied',
      { justSent: { dropped: 1 } },
      '1 change couldn’t be applied, as the list changed meanwhile.',
    ],
    [
      'how many are still waiting after some were sent',
      { justSent: { dropped: 0 }, waiting: 3 },
      '3 changes waiting to sync.',
    ],
  ])('says %s', (_, state, text) => {
    expect(said(state)?.text).toMatch(text)
  })

  it('says nothing online, with nothing waiting or just sent', () => {
    expect(said({})).toBeUndefined()
  })
})
