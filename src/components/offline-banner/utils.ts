import { shortDate, toDateKey } from '@/utils/meal-schedule'
import type { BannerMessage, BannerState } from './types'

const clock = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
})

// When something was saved: the time, as "3:42 PM", with the day when it
// wasn't today, as "Nov 17, 3:42 PM"
function savedWhen(at: number, now: Date) {
  const day = toDateKey(new Date(at))
  const time = clock.format(at)
  return day === toDateKey(now) ? time : `${shortDate(day)}, ${time}`
}

const changes = (count: number) =>
  `${count} ${count === 1 ? 'change' : 'changes'}`

/**
 * What the banner under the app bar says: offline, that it is, and what
 * shows, which on the shopping list is the list as of when it was saved,
 * where that's known; just after changes made offline were sent, that they
 * were, or how many couldn't be applied; and how many are still waiting.
 * Nothing when there's nothing to say.
 */
export function bannerMessage({
  offline,
  listSavedAt,
  waiting,
  justSent,
  now,
}: BannerState): BannerMessage | undefined {
  const waitingText = waiting > 0 ? `${changes(waiting)} waiting to sync.` : ''
  const withWaiting = (text: string) =>
    [text, waitingText].filter(Boolean).join(' ')

  if (offline) {
    const shown =
      listSavedAt === undefined
        ? 'Showing what was saved on this device.'
        : `Showing your list as of ${savedWhen(listSavedAt, now)}.`
    return { text: withWaiting(`You’re offline. ${shown}`), tone: 'offline' }
  }
  if (justSent && justSent.dropped > 0) {
    const { dropped } = justSent
    const text = `${changes(dropped)} couldn’t be applied, as the list changed meanwhile.`
    return { text: withWaiting(text), tone: 'dropped' }
  }
  if (justSent && waiting === 0) {
    return { text: 'All changes synced.', tone: 'synced' }
  }
  if (waiting > 0) return { text: waitingText, tone: 'waiting' }
}
