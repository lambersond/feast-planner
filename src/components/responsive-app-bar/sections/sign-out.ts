import { signOut } from 'next-auth/react'
import { resetHouseholdState } from '@/hooks/household-state'
import { clearDeviceData } from '@/utils/device-data'
import { loadPage } from '@/utils/page-load'
import { forgetThisDevice } from '@/utils/push-device'

// The longest signing out waits for this device to be forgotten for push
const FORGET_DEVICE_WAIT_MS = 1000

/**
 * Stops notifications to this device before signing out, as whoever signs
 * in next shouldn't get them, without holding signing out up when that's
 * slow or fails, and deletes what the device kept of theirs for offline
 * once they're signed out. Without a connection, signing out fails, and
 * they stay signed in, with all that's kept, as their changes waiting to
 * be sent.
 */
export async function signOutOfThisDevice() {
  let timer: ReturnType<typeof setTimeout> | undefined
  const waited = new Promise<void>(resolve => {
    timer = setTimeout(resolve, FORGET_DEVICE_WAIT_MS)
  })
  await Promise.race([forgetThisDevice().catch(() => {}), waited])
  clearTimeout(timer)
  const { url } = await signOut({ redirect: false, callbackUrl: '/' })
  // Nothing of their household stays on screen while it goes
  resetHouseholdState()
  // Nor on the device, for whoever opens it next
  await clearDeviceData().catch(() => {})
  loadPage(url)
}
