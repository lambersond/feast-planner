import {
  AlarmClock,
  Bell,
  BookmarkPlus,
  Heart,
  House,
  type LucideIcon,
  Shield,
  Smartphone,
} from 'lucide-react'
import type { SettingGroup, SettingKey } from './types'

/**
 * The address's mark of the setting open in its drawer, as in
 * `/account?open=support`, which the Stripe portal and the privacy policy
 * link to.
 */
export const OPEN_PARAM = 'open'

/** Each setting's name, on its row and as its drawer's title. */
export const SETTING_LABELS: Record<SettingKey, string> = {
  household: 'Household',
  reminder: 'Daily meal reminder',
  device: 'Notifications on this device',
  install: 'Install the app',
  save: 'Save recipes from any site',
  support: 'Support Feast Planner',
}

export const SETTING_ICONS: Record<SettingKey, LucideIcon> = {
  household: House,
  reminder: AlarmClock,
  device: Bell,
  install: Smartphone,
  save: BookmarkPlus,
  support: Heart,
}

/** The settings, in their groups, in the order the page lists them. */
export const SETTING_GROUPS: SettingGroup[] = [
  { name: 'Household', keys: ['household'] },
  { name: 'Notifications', keys: ['reminder', 'device'] },
  { name: 'This device', keys: ['install', 'save'] },
  {
    name: 'More',
    keys: ['support'],
    link: { label: 'Your data and privacy', href: '/privacy', icon: Shield },
  },
]
