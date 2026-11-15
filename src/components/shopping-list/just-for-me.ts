import { useSyncExternalStore } from 'react'

// Whether what's added goes on the person's own list rather than the
// household's, remembered in this browser. Kept here too, for browsers that
// block storage.
const JUST_FOR_ME_KEY = 'feast-planner:shopping-list-just-for-me'
const listeners = new Set<VoidFunction>()
let chosenHere = false

function readJustForMe() {
  try {
    return localStorage.getItem(JUST_FOR_ME_KEY) === 'true'
  } catch {
    return chosenHere
  }
}

function chooseJustForMe(on: boolean) {
  chosenHere = on
  try {
    localStorage.setItem(JUST_FOR_ME_KEY, String(on))
  } catch {
    // Kept for this visit only
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: VoidFunction) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Whether, in this browser, what the person adds goes on their own list
 * rather than the household's: not until they choose it, and a way to
 * choose.
 */
export function useJustForMe() {
  const on = useSyncExternalStore(subscribe, readJustForMe, () => false)

  return [on, chooseJustForMe] as const
}
