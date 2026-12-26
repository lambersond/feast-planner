import { getSession } from 'next-auth/react'
import { clearOutbox } from './shopping-list-outbox/outbox'
import {
  FORGET_SAVED,
  PERSONAL_CACHES,
  PUT_AWAY_OFFERED_KEY,
} from '@/constants/offline'

// Who was signed in on this device last, whose what's saved on it is. Kept
// here too, for browsers that block storage, for this visit.
const OWNER_KEY = 'feast-planner:device-owner'
let ownerThisVisit: string | undefined

function readOwner() {
  try {
    return localStorage.getItem(OWNER_KEY) ?? undefined
  } catch {
    return ownerThisVisit
  }
}

function writeOwner(owner: string) {
  ownerThisVisit = owner
  try {
    localStorage.setItem(OWNER_KEY, owner)
  } catch {
    // Kept for this visit only
  }
}

// Tells the service worker running this page something, when there is one
function tellServiceWorker(message: object) {
  try {
    navigator.serviceWorker?.controller?.postMessage(message)
  } catch {
    // As in a sandboxed frame, where reading navigator.serviceWorker throws
  }
}

// The copies of pages, data and photos the service worker saved
async function deleteSavedCopies() {
  if (!('caches' in globalThis)) return
  await Promise.all(
    Object.values(PERSONAL_CACHES).map(name => caches.delete(name)),
  )
  // It also forgets what it noted of them, which names the pages and photos
  tellServiceWorker({ type: FORGET_SAVED })
}

// What Put in pantry offered, which names what the person bought
function forgetOffered() {
  try {
    localStorage.removeItem(PUT_AWAY_OFFERED_KEY)
  } catch {
    // Storage is blocked, so nothing was kept there
  }
}

/**
 * Deletes what this device keeps of the person's for using Feast Planner
 * offline: the copies of the pages, data and photos they've seen, and the
 * shopping list's changes waiting to be sent; and what Put in pantry
 * offered them, as it names what they bought. The app's own code, the same
 * for everyone, stays. Whatever else is kept of theirs on the device for
 * offline use is to be deleted here too.
 */
export async function clearDeviceData() {
  forgetOffered()
  await Promise.all([deleteSavedCopies(), clearOutbox()])
}

/**
 * Makes this device the person's with the id `userId`, as they sign in:
 * when someone else was signed in on it last, or who was isn't known, what
 * was saved on it of theirs is deleted first, so it's never shown to them.
 * Who's signed in, saved as they signed in, before this, is saved again,
 * so they stay signed in offline.
 */
export async function claimDevice(userId: number) {
  const owner = String(userId)
  if (readOwner() !== owner) {
    await clearDeviceData()
    await getSession({ broadcast: false })
  }
  writeOwner(owner)
}
