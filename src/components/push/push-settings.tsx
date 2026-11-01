'use client'

import { useId } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { AddToHomeScreen } from './add-to-home-screen'
import { usePushSettings } from './use-push-settings'
import { Alert, Button } from '@/components/common'
import type { Said } from './types'

const CARD =
  'flex flex-col gap-4 rounded-2xl border border-border-light bg-card p-4 shadow-card sm:p-6'

const TEXT = 'text-text-secondary focus:outline-none'

// Notifications are set up when the app's built with Feast Planner's key
const publicKey = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()

const SAYS: Record<Said, string> = {
  unsupported: 'This browser can’t show notifications from Feast Planner.',
  blocked:
    'Notifications from Feast Planner are blocked on this device. To turn them back on, allow them for this site in your browser’s settings, or for Feast Planner in your phone’s settings.',
  off: 'Get a notification here when someone invites you to a household, joins yours, or plans meals for it.',
  on: 'Notifications are on for this device.',
}

function DeviceNotifications({ vapidKey }: Readonly<{ vapidKey: string }>) {
  const headingId = useId()
  const textId = useId()
  const { state, busy, error, button, text, turnOn, turnOff } =
    usePushSettings(vapidKey)

  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h2 id={headingId} className='text-xl font-bold'>
        Notifications on this device
      </h2>
      {state === 'add-to-home-screen' && <AddToHomeScreen />}
      {state !== 'checking' && state !== 'add-to-home-screen' && (
        <p id={textId} ref={text} tabIndex={-1} className={TEXT}>
          {SAYS[state]}
        </p>
      )}
      {state === 'off' && (
        <Button
          ref={button}
          icon={Bell}
          loading={busy}
          onClick={turnOn}
          aria-describedby={textId}
          className='self-start'
        >
          Turn on notifications
        </Button>
      )}
      {state === 'on' && (
        <Button
          ref={button}
          variant='secondary'
          icon={BellOff}
          loading={busy}
          onClick={turnOff}
          aria-describedby={textId}
          className='self-start'
        >
          Turn off
        </Button>
      )}
      {error && <Alert tone='error'>{error}</Alert>}
    </section>
  )
}

/**
 * Notifications on this device: a way to turn them on or off, or what's
 * stopping them. Nothing shows when the app has no key to send them with.
 */
export function PushSettings() {
  const key = publicKey()

  if (!key) return
  return <DeviceNotifications vapidKey={key} />
}
