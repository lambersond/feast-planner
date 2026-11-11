import { useEffect, useRef, useState } from 'react'
import { pushSupport } from './push-support'
import { errorMessage } from '@/utils/error-message'
import {
  findSubscription,
  madeWithKey,
  saveDevice,
  turnOffThisDevice,
  turnOnThisDevice,
} from '@/utils/push-device'
import type { PushSettingsState, PushState } from './types'

const DIDNT_WORK = 'That didn’t work. Try again.'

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

/**
 * Notifications on this device, sent with Feast Planner's `key`: whether
 * they're on, or what's stopping them, and turning them on or off, with
 * where focus goes once that's done.
 */
export function usePushSettings(key: string): PushSettingsState {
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
    let current = true
    void workOut(key).then(({ state: found, subscription }) => {
      if (!current) return
      setState(found)
      // Saved again, so it notifies whoever's signed in now, as on a device
      // someone else used before
      if (subscription) {
        saveDevice(subscription).catch(error_ => {
          if (current) setError(errorMessage(error_, DIDNT_WORK))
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
      setError(errorMessage(error_, DIDNT_WORK))
    }
    setBusy(false)
  }

  const turnOff = async () => {
    start()
    try {
      await turnOffThisDevice()
      setState('off')
    } catch (error_) {
      setError(errorMessage(error_, DIDNT_WORK))
    }
    setBusy(false)
  }

  return { state, busy, error, button, text, turnOn, turnOff }
}
