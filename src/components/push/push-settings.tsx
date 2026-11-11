'use client'

import { useId } from 'react'
import { PushControls } from './push-controls'
import { vapidPublicKey } from './push-support'
import { usePushSettings } from './use-push-settings'

const CARD =
  'flex flex-col gap-4 rounded-2xl border border-border-light bg-card p-4 shadow-card sm:p-6'

function DeviceNotifications({ vapidKey }: Readonly<{ vapidKey: string }>) {
  const headingId = useId()
  const push = usePushSettings(vapidKey)

  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h2 id={headingId} className='text-xl font-bold'>
        Notifications on this device
      </h2>
      <PushControls push={push} />
    </section>
  )
}

/**
 * Notifications on this device: a way to turn them on or off, or what's
 * stopping them. Nothing shows when the app has no key to send them with.
 */
export function PushSettings() {
  const key = vapidPublicKey()

  if (!key) return
  return <DeviceNotifications vapidKey={key} />
}
