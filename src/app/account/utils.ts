import { OPEN_PARAM, SETTING_GROUPS, SETTING_LABELS } from './constants'
import { SUPPORT_PRICES } from '@/constants/support'
import type {
  Choice,
  DevicePush,
  MeResponse,
  RowValue,
  SettingGroup,
  SettingKey,
  ShownReminder,
  TimeZoneGroup,
} from './types'
import type { InstallState } from '@/components/install-app/types'
import type { PushState } from '@/components/push'
import type { LoadedHousehold } from '@/hooks/types'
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

// Such as "1 person" or "3 people"
const counted = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

const isSettingKey = (key: string | null): key is SettingKey =>
  key !== null && Object.hasOwn(SETTING_LABELS, key)

/** The setting an address's search (`?open=reminder`) opens, if any. */
export function settingIn(search: string) {
  const key = new URLSearchParams(search).get(OPEN_PARAM)
  return isSettingKey(key) ? key : undefined
}

/**
 * A page's address, from its path on, opening `open` in its drawer, or
 * none, and keeping all else it says.
 */
export function addressWith(href: string, open?: SettingKey) {
  const url = new URL(href)
  if (open) url.searchParams.set(OPEN_PARAM, open)
  else url.searchParams.delete(OPEN_PARAM)
  return `${url.pathname}${url.search}${url.hash}`
}

/**
 * The settings the page leaves out: this device's notifications without a
 * key to send them with, and support until it can be paid.
 */
export function hiddenSettings({
  push,
  support,
}: {
  push: boolean
  support: boolean
}) {
  const hidden: SettingKey[] = []
  if (!push) hidden.push('device')
  if (!support) hidden.push('support')
  return hidden
}

/**
 * The setting open in its drawer: the one the address says, unless the page
 * leaves it out, as a link or a reload can ask for.
 */
export const shownSetting = (
  open: SettingKey | undefined,
  hidden: readonly SettingKey[],
) => (open && !hidden.includes(open) ? open : undefined)

/** The groups of settings, in order, without those the page leaves out. */
export const visibleGroups = (hidden: readonly SettingKey[]): SettingGroup[] =>
  SETTING_GROUPS.map(group => ({
    ...group,
    keys: group.keys.filter(key => !hidden.includes(key)),
  }))

/**
 * The household's row: its name and how many are in it, or for someone in
 * none, their invitations. Nothing until it's loaded.
 */
export function householdValue(loaded: LoadedHousehold): RowValue | undefined {
  if (loaded.status !== 'ready') return
  const { household, invitations } = loaded.state
  if (household) {
    return {
      value: household.displayName,
      detail: counted(household.members.length, 'person', 'people'),
    }
  }
  if (invitations.length === 0) return { value: 'None' }
  return { value: counted(invitations.length, 'invitation', 'invitations') }
}

/** The reminder's row: on at its hour, or off. Nothing until it's loaded. */
export function reminderValue(shown?: ShownReminder): RowValue | undefined {
  if (!shown) return
  return { value: shown.on ? `On · ${hourLabel(shown.hour)}` : 'Off' }
}

const DEVICE_VALUES: Record<PushState, string | undefined> = {
  on: 'On',
  off: 'Off',
  'add-to-home-screen': 'Off',
  blocked: 'Blocked',
  unsupported: 'Not available',
  checking: undefined,
}

/** This device's notifications' row. Nothing while that's worked out. */
export function deviceValue(state: PushState): RowValue | undefined {
  const value = DEVICE_VALUES[state]
  return value ? { value } : undefined
}

const INSTALL_VALUES: Record<InstallState, string | undefined> = {
  'installed-here': 'Installed',
  'just-installed': 'Installed',
  'can-prompt': 'Not installed',
  // Neither can tell whether it's installed
  ios: undefined,
  manual: undefined,
}

/** The app's row: whether it's installed here, when the page can tell. */
export function installValue(state: InstallState): RowValue | undefined {
  const value = INSTALL_VALUES[state]
  return value ? { value } : undefined
}

/** Support's row: the person's tier, while they have one. */
export function supportValue(support?: SupportState): RowValue | undefined {
  if (!support?.tier) return
  return { value: SUPPORT_PRICES[support.tier].name }
}

/** Such as "14 recipes created · 32 saved". */
export const recipeCounts = ({ createdRecipes, savedRecipes }: MeResponse) =>
  `${counted(createdRecipes, 'recipe', 'recipes')} created · ${savedRecipes} saved`
