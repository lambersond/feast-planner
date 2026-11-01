import { useSyncExternalStore } from 'react'
import type { Grouping } from './types'

// How the list is grouped, remembered in this browser. Kept here too, for
// browsers that block storage.
const GROUPING_KEY = 'feast-planner:shopping-list-grouping'
const groupingListeners = new Set<VoidFunction>()
let chosenGrouping: Grouping | undefined

function readGrouping(): Grouping {
  try {
    const saved = localStorage.getItem(GROUPING_KEY)
    return saved === 'meal' || saved === 'dish' ? saved : 'item'
  } catch {
    return chosenGrouping ?? 'item'
  }
}

function chooseGrouping(grouping: Grouping) {
  chosenGrouping = grouping
  try {
    localStorage.setItem(GROUPING_KEY, grouping)
  } catch {
    // Kept for this visit only
  }
  for (const listener of groupingListeners) listener()
}

function subscribeGrouping(listener: VoidFunction) {
  groupingListeners.add(listener)
  return () => {
    groupingListeners.delete(listener)
  }
}

/**
 * How the list is grouped in this browser, each item once until another
 * way is chosen, and a way to choose another.
 */
export function useChosenGrouping() {
  const grouping = useSyncExternalStore(
    subscribeGrouping,
    readGrouping,
    () => 'item' as const,
  )

  return [grouping, chooseGrouping] as const
}
