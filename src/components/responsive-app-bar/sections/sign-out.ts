import { signOut } from 'next-auth/react'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetThisDevice } from '@/utils/push-device'

// The longest signing out waits for this device to be forgotten for push
const FORGET_DEVICE_WAIT_MS = 1000

/**
 * Stops notifications to this device before signing out, as whoever signs
 * in next shouldn't get them, without holding signing out up when that's
 * slow or fails.
 */
export async function signOutOfThisDevice() {
  let timer: ReturnType<typeof setTimeout> | undefined
  const waited = new Promise<void>(resolve => {
    timer = setTimeout(resolve, FORGET_DEVICE_WAIT_MS)
  })
  await Promise.race([forgetThisDevice().catch(() => {}), waited])
  clearTimeout(timer)
  // Nothing of their household stays on screen while it signs out
  resetHouseholdState()
  signOut({ callbackUrl: '/' })
}
