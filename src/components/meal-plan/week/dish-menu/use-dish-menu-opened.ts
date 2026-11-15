import { useSyncExternalStore } from 'react'
import { MENU_OPENED_KEY } from './constants'

// For browsers that block storage, kept for this visit
let openedHere = false
const listeners = new Set<VoidFunction>()

function subscribe(listener: VoidFunction) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function readOpened() {
  try {
    return openedHere || localStorage.getItem(MENU_OPENED_KEY) === 'true'
  } catch {
    return openedHere
  }
}

/** Notes, on this device from now on, that a dish's menu has been opened. */
export function noteDishMenuOpened() {
  if (readOpened()) return
  try {
    localStorage.setItem(MENU_OPENED_KEY, 'true')
  } catch {
    openedHere = true
  }
  for (const listener of listeners) listener()
}

/**
 * Whether a dish's menu has been opened on this device, so the hint that
 * says how to open it has done its job. Taken as yes before the page is in
 * the browser, so the hint doesn't flash.
 */
export function useDishMenuOpened() {
  return useSyncExternalStore(subscribe, readOpened, () => true)
}
