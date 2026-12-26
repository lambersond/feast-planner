import { useMemo, useSyncExternalStore } from 'react'
import { PUT_AWAY_OFFERED_KEY as OFFERED_KEY } from '@/constants/offline'

// The keys of the things ticked on the list that Put in pantry has offered
// in this browser, with Not now or the panel, so its card doesn't come back
// for them, as a JSON list. Kept here too, for browsers that block storage
// or turn down what's written, as when it's full; once storage has turned
// it down, what's kept here is newer, so it's what's read.
const NONE = '[]'
const offeredListeners = new Set<VoidFunction>()
let offeredHere = NONE
let keptHereOnly = false

// As it's kept, which stays the same string while it doesn't change
function readOffered() {
  if (keptHereOnly) return offeredHere
  try {
    return localStorage.getItem(OFFERED_KEY) ?? NONE
  } catch {
    return offeredHere
  }
}

// The keys in what's kept, or none when it isn't a list of them
function keysIn(kept: string): string[] {
  try {
    const keys: unknown = JSON.parse(kept)
    return Array.isArray(keys)
      ? keys.filter((key): key is string => typeof key === 'string')
      : []
  } catch {
    return []
  }
}

function keepKeys(keys: string[]) {
  offeredHere = JSON.stringify(keys)
  try {
    localStorage.setItem(OFFERED_KEY, offeredHere)
    keptHereOnly = false
  } catch {
    // Kept for this visit only
    keptHereOnly = true
  }
  for (const listener of offeredListeners) listener()
}

function subscribeOffered(listener: VoidFunction) {
  offeredListeners.add(listener)
  return () => {
    offeredListeners.delete(listener)
  }
}

/** Notes things as offered, beside those offered before. */
export function markOffered(keys: string[]) {
  const offered = keysIn(readOffered())
  keepKeys([...new Set([...offered, ...keys])])
}

/**
 * Forgets what was offered that isn't among `keys`, everything still
 * ticked on the lists, so a thing ticked again on another list, as next
 * week's, is offered again. Nothing's written when nothing's forgotten.
 */
export function forgetOfferedBut(keys: string[]) {
  const offered = keysIn(readOffered())
  const kept = offered.filter(key => keys.includes(key))
  if (kept.length < offered.length) keepKeys(kept)
}

/** The things Put in pantry has offered in this browser, by key. */
export function useOffered() {
  const kept = useSyncExternalStore(subscribeOffered, readOffered, () => NONE)

  return useMemo(() => new Set(keysIn(kept)), [kept])
}
