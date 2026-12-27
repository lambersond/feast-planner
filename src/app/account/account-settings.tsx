'use client'

import { SettingsList } from './settings-list'
import { usePushSettings, vapidPublicKey } from '@/components/push'
import type { AccountSettingsProps } from './types'

// The settings with this device's notifications, which need the key
function WithDevicePush({
  vapidKey,
  support,
}: Readonly<{ vapidKey: string; support: boolean }>) {
  const push = usePushSettings(vapidKey)

  return <SettingsList push={push} support={support} />
}

/**
 * The person's account settings, with this device's notifications when the
 * app has a key to send them with, and without them otherwise.
 */
export function AccountSettings({ support }: Readonly<AccountSettingsProps>) {
  const key = vapidPublicKey()

  if (key) return <WithDevicePush vapidKey={key} support={support} />
  return <SettingsList support={support} />
}
