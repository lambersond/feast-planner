import type { InstallState } from '@/components/install-app/types'
import type { PushState, usePushSettings } from '@/components/push'
import type {
  StripePageControls,
  SupportStateControls,
} from '@/components/support/types'
import type { LoadedHousehold } from '@/hooks/types'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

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

/** This device's notifications, and turning them on or off. */
export type DevicePushSettings = ReturnType<typeof usePushSettings>

/**
 * The daily reminder, as useMealReminder has it: once it's loaded, or why it
 * couldn't be, what's said once a change is saved, and changing it.
 */
export type MealReminderState = {
  shown?: ShownReminder
  loadError?: string
  said: string
  error?: string
  change: (changes: Partial<ShownReminder>) => void
}

export type MealReminderSettingProps = {
  reminder: MealReminderState
  push: DevicePush
  /** Opens this device's notifications, when there's a way to turn them on. */
  onTurnOn?: VoidFunction
}

/** A setting on the account page, opened in its drawer, by its address mark. */
export type SettingKey =
  'household' | 'reminder' | 'device' | 'install' | 'save' | 'support'

/** A row that leads to another page rather than opening a drawer. */
export type SettingLink = { label: string; href: string; icon: LucideIcon }

/** A group of settings on the account page, under its name. */
export type SettingGroup = {
  name: string
  keys: SettingKey[]
  link?: SettingLink
}

/** What a setting's row says of it, such as "On · 7 AM", and more below. */
export type RowValue = { value: string; detail?: string }

/**
 * How the person supports Feast Planner, once it's loaded, or why it
 * couldn't be, and going to Stripe's portal to manage it.
 */
export type AccountSupport = SupportStateControls &
  Pick<StripePageControls, 'opening' | 'failure'> & { manage: () => void }

export type AccountSettingsProps = {
  /** Whether Stripe's keys are set, so support can be offered. */
  support: boolean
}

export type SettingsListProps = {
  /** This device's notifications, unless the app has no key to send them. */
  push?: DevicePushSettings
  support: boolean
}

type SettingRowLook = {
  label: string
  icon: LucideIcon
  /** In the primary color, as support's is. */
  accent?: boolean
  value?: RowValue
}

/** A row that opens its setting's drawer, or one that leads to a page. */
export type SettingRowProps = SettingRowLook &
  (
    | {
        onOpen: VoidFunction
        rowRef: (element: HTMLElement | null) => void
        href?: never
      }
    | { href: string; onOpen?: never; rowRef?: never }
  )

export type SettingsGroupProps = { name: string; children: ReactNode }

export type AccountProfileProps = { profile?: MeResponse }

export type HouseholdSectionProps = { loaded: LoadedHousehold }

export type InstallAppSectionProps = { state: InstallState }

/** Each setting's drawer, as it's drawn. */
export type SettingBodies = Record<SettingKey, ReactNode>
