import type { PushState } from '@/components/push'
import type { SupportChoice } from '@/schemas/support-schema'

export type MeResponse = {
  name: string
  image: string
  createdRecipes: number
  savedRecipes: number
}

/** The daily reminder as its setting shows it: on or off, and when it comes. */
export type ShownReminder = { on: boolean; hour: number; timeZone: string }

/** One of the day's hours, or a time zone, to choose from. */
export type Choice<T> = { value: T; label: string }

/** A part of the world's time zones, such as America's, to choose from. */
export type TimeZoneGroup = { region: string; zones: Choice<string>[] }

/**
 * Whether this device gets notifications, as usePushSettings has it, or
 * 'unavailable' when the app has no key to send them with.
 */
export type DevicePush = PushState | 'unavailable'

export type MealReminderSettingProps = { push: DevicePush }

/** What can be opened at Stripe: Checkout, for a choice, or the portal. */
export type StripeAction = SupportChoice | 'portal'

export type SupportChoicesProps = {
  /** What's being opened at Stripe, as actionKey says it, if anything. */
  opening?: string
  onChoose: (choice: SupportChoice) => void
}
