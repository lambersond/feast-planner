import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
// For browsers that won't store it, such as in a private window
const remembered = new Set<string>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function isDismissed(key: string) {
  if (remembered.has(key)) return true
  try {
    return localStorage.getItem(key) === 'dismissed'
  } catch {
    return false
  }
}

/**
 * Whether something offered, such as a tip, was dismissed in this browser,
 * and a way to dismiss it. It counts as dismissed until the page has loaded,
 * so it doesn't flash.
 */
export function useDismissed(key: string): [boolean, () => void] {
  const dismissed = useSyncExternalStore(
    subscribe,
    () => isDismissed(key),
    () => true,
  )

  const dismiss = () => {
    remembered.add(key)
    try {
      localStorage.setItem(key, 'dismissed')
    } catch {
      // Remembered until the page is closed
    }
    for (const listener of listeners) listener()
  }

  return [dismissed, dismiss]
}
