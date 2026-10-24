'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Bell, BellOff, Share } from 'lucide-react'
import { pushSupport, type PushSupport } from './push-support'
import { Alert, Button } from '@/components/common'
import {
  findSubscription,
  madeWithKey,
  saveDevice,
  turnOffThisDevice,
  turnOnThisDevice,
} from '@/utils/push-device'

type PushState = Exclude<PushSupport, 'available'> | 'checking' | 'off' | 'on'

const CARD =
  'flex flex-col gap-4 rounded-2xl border border-border-light bg-card p-4 shadow-card sm:p-6'

const TEXT = 'text-text-secondary focus:outline-none'

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'That didn’t work. Try again.'

// Notifications are set up when the app's built with Feast Planner's key
const publicKey = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()

/**
 * Whether this browser can notify, and its subscription when it does. One
 * made with another key, as before the key was changed, can't be sent to,
 * so notifications are off until it's replaced.
 */
async function workOut(key: string): Promise<{
  state: PushState
  subscription?: PushSubscription
}> {
  const support = pushSupport()
  if (support !== 'available') return { state: support }
  if (Notification.permission !== 'granted') return { state: 'off' }

  const subscription = await findSubscription().catch(() => {})
  return subscription && madeWithKey(subscription, key)
    ? { state: 'on', subscription }
    : { state: 'off' }
}

function AddToHomeScreen() {
  return (
    <div className='flex flex-col gap-2 text-text-secondary'>
      <p>
        On an iPhone or iPad, Feast Planner can notify you once it’s on your
        Home Screen:
      </p>
      <ol className='flex list-decimal flex-col gap-1 pl-5'>
        <li>
          Tap Share{' '}
          <Share
            aria-hidden
            className='inline size-4 align-text-bottom text-text-primary'
          />{' '}
          in Safari.
        </li>
        <li>Tap Add to Home Screen.</li>
        <li>
          Open Feast Planner from your Home Screen, and turn notifications on
          here.
        </li>
      </ol>
    </div>
  )
}

// What's said in each state, but while it's being worked out, and on an
// iPhone or iPad not yet on the Home Screen, which gets steps instead
type Said = Exclude<PushState, 'checking' | 'add-to-home-screen'>

const SAYS: Record<Said, string> = {
  unsupported: 'This browser can’t show notifications from Feast Planner.',
  blocked:
    'Notifications from Feast Planner are blocked on this device. To turn them back on, allow them for this site in your browser’s settings, or for Feast Planner in your phone’s settings.',
  off: 'Get a notification here when someone invites you to a household, or joins yours.',
  on: 'Notifications are on for this device.',
}

/**
 * Notifications on this device: a way to turn them on or off, or what's
 * stopping them. Nothing shows when the app has no key to send them with.
 */
export function PushSettings() {
  const headingId = useId()
  const textId = useId()
  const key = publicKey()
  const [state, setState] = useState<PushState>('checking')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  // Once turning them on or off is done, focus goes back to the button, or
  // to what's said when there's none, as the one tapped was disabled or has
  // gone. Not when the person's moved on to something else meanwhile.
  const acted = useRef(false)
  const button = useRef<HTMLButtonElement>(null)
  const text = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (!key) return
    let current = true
    workOut(key).then(({ state: found, subscription }) => {
      if (!current) return
      setState(found)
      // Saved again, so it notifies whoever's signed in now, as on a device
      // someone else used before
      if (subscription) {
        saveDevice(subscription).catch(error_ => {
          if (current) setError(errorMessage(error_))
        })
      }
    })
    return () => {
      current = false
    }
  }, [key])

  useEffect(() => {
    if (busy || !acted.current) return
    acted.current = false
    const focused = document.activeElement
    if (focused && focused !== document.body) return
    ;(button.current ?? text.current)?.focus()
  }, [busy, state])

  if (!key) return

  const start = () => {
    acted.current = true
    setError(undefined)
    setBusy(true)
  }

  const turnOn = async () => {
    // Asked straight from the tap, as Safari asks only then
    const asking = Notification.requestPermission()
    start()
    try {
      const permission = await asking
      if (permission === 'granted') {
        await turnOnThisDevice(key)
        setState('on')
      } else if (permission === 'denied') {
        setState('blocked')
      }
      // Otherwise they closed the question, so they're still off
    } catch (error_) {
      setError(errorMessage(error_))
    }
    setBusy(false)
  }

  const turnOff = async () => {
    start()
    try {
      await turnOffThisDevice()
      setState('off')
    } catch (error_) {
      setError(errorMessage(error_))
    }
    setBusy(false)
  }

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
