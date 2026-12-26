import {
  SUPPORT_PRICES,
  SUPPORT_RETURNS,
  type SupportInterval,
  type SupportReturn,
  type SupportTier,
} from '@/constants/support'
import type {
  Choice,
  DevicePush,
  ShownReminder,
  StripeAction,
  TimeZoneGroup,
} from './types'
import type { MealReminderSetting } from '@/schemas/meal-reminder-schema'
import type { HouseholdMember, SupportState } from '@/schemas/types'

/** The first word of a member's name, or "A member" when they have none. */
export const firstName = (member: HouseholdMember) =>
  member.name.trim().split(/\s+/, 1)[0] || 'A member'

// Such as "You have 2 invitations"
export const invitationsPhrase = (count: number) =>
  `You have ${count} ${count === 1 ? 'invitation' : 'invitations'}`

/** An hour of the day as a clock says it, such as "12 AM" or "7 PM". */
const hourLabel = (hour: number) =>
  `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`

/** The hours a reminder can come at, from midnight on. */
export const REMINDER_HOURS: Choice<number>[] = Array.from(
  { length: 24 },
  (_, hour) => ({ value: hour, label: hourLabel(hour) }),
)

/** The time zone this device is set to, or UTC when it doesn't say. */
export function deviceTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

/**
 * The time zones this browser knows, with `also`, such as the one a
 * reminder was saved with on another device, each once.
 */
export function knownTimeZones(also: string[]) {
  const known = Intl.supportedValuesOf?.('timeZone') ?? []
  return [...new Set([...known, ...also])]
}

const byLabel = (a: Choice<string>, b: Choice<string>) =>
  a.label.localeCompare(b.label)

// A time zone by its place, such as "Buenos Aires, Argentina" for
// America/Argentina/Buenos_Aires, or its name, such as UTC
function placeOf(timeZone: string) {
  const places = timeZone.replaceAll('_', ' ').split('/').slice(1)
  return places.length > 0 ? places.toReversed().join(', ') : timeZone
}

/**
 * Time zones to choose from, by the part of the world they're in, such as
 * America, then by place, A to Z. Those in none, such as UTC, are Other.
 */
export function timeZoneGroups(timeZones: string[]): TimeZoneGroup[] {
  const groups = new Map<string, Choice<string>[]>()
  for (const timeZone of timeZones) {
    const region = timeZone.includes('/') ? timeZone.split('/', 1)[0] : 'Other'
    const zones = groups.get(region) ?? []
    zones.push({ value: timeZone, label: placeOf(timeZone) })
    groups.set(region, zones)
  }
  return [...groups]
    .map(([region, zones]) => ({ region, zones: zones.toSorted(byLabel) }))
    .toSorted((a, b) => a.region.localeCompare(b.region))
}

/** The reminder as it's saved: when it comes only while it's on. */
export const toSetting = ({
  on,
  hour,
  timeZone,
}: ShownReminder): MealReminderSetting => (on ? { on, hour, timeZone } : { on })

/**
 * Why the reminder won't come to this device, said beside it while it's
 * on: notifications aren't on here, or can't be sent at all. Nothing while
 * that's being worked out.
 */
export function reminderNote(push: DevicePush) {
  if (push === 'on' || push === 'checking') return
  if (push === 'unavailable') {
    return 'Notifications aren’t available right now, so the reminder can’t be sent.'
  }
  return 'Notifications aren’t on for this device, so the reminder won’t come here.'
}

/** A tier's price, such as "$3 a month". */
export const priceLabel = (tier: SupportTier, interval: SupportInterval) =>
  `$${SUPPORT_PRICES[tier][interval]} a ${interval}`

/**
 * What's being opened at Stripe, as one word, such as "tasty-month",
 * "once" or "portal", so the button that opened it can say it's waiting.
 */
export function actionKey(action: StripeAction) {
  if (action === 'portal') return action
  if (action.kind === 'once') return action.kind
  return `${action.tier}-${action.interval}`
}

/**
 * What the thanks for subscribing says of the new tier while the page
 * hasn't heard of it: that it's coming, while the page still looks for it,
 * or else how to see it. Nothing once it shows, or when the page can't.
 */
export function tierNote(support: SupportState | undefined, checking: boolean) {
  if (!support?.available || support.tier) return
  return checking
    ? 'Your tier will show here in a moment.'
    : 'Your tier can take a few minutes to show here. Refresh the page to see it.'
}

const isReturn = (mark: string | null): mark is SupportReturn =>
  SUPPORT_RETURNS.includes(mark as SupportReturn)

/**
 * How Stripe sent the person back, as the page's address says
 * (`?support=paid`), with the address without it, or nothing when it
 * doesn't say.
 */
export function returnFrom(href: string) {
  const url = new URL(href)
  const from = url.searchParams.get('support')
  if (!isReturn(from)) return
  url.searchParams.delete('support')
  return { from, href: url.href }
}
