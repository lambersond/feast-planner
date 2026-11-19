import { useEffect } from 'react'
import { claimDevice } from '@/utils/device-data'

/**
 * Makes this device the signed-in person's, with the id `userId`: what was
 * saved on it of someone else's, for offline, is deleted as they sign in.
 */
export function useClaimDevice(userId: number | undefined) {
  useEffect(() => {
    if (userId === undefined) return
    claimDevice(userId).catch((error: unknown) => {
      console.error('What was saved on this device couldn’t be cleared', error)
    })
  }, [userId])
}
