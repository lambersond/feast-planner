'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { HOUSEHOLD_LIMITS } from '@/constants'
import { fetchHouseholdState } from '@/utils/household-api'
import type { Household, HouseholdState } from '@/schemas/household-schema'

export type LoadedHousehold =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; state: HouseholdState }

const LOADING: LoadedHousehold = { status: 'loading' }

// Kept for the page and the bell in the app bar to share, so a change on
// one shows on the other without asking the API again
let loaded: LoadedHousehold = LOADING
// Counts changes made here, so a load that started before one doesn't
// undo it when it finishes
let version = 0
let loading: { version: number; done: Promise<void> } | undefined
const listeners = new Set<VoidFunction>()

function show(next: LoadedHousehold) {
  loaded = next
  for (const listener of listeners) listener()
}

function subscribe(listener: VoidFunction) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const errorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : 'Your household couldn’t be loaded. Refresh the page to try again.'

/**
 * Loads the person's household and invitations, once at a time. When it
 * fails after it's been shown, what's shown stays.
 */
export function loadHouseholdState(): Promise<void> {
  if (loading?.version === version) return loading.done

  const started = version
  const done = fetchHouseholdState().then(
    state => {
      if (version === started) show({ status: 'ready', state })
    },
    (error: unknown) => {
      if (version === started && loaded.status !== 'ready') {
        show({ status: 'error', message: errorMessage(error) })
      }
    },
  )
  loading = { version: started, done }
  done.finally(() => {
    if (loading?.done === done) loading = undefined
  })
  return done
}

/** Changes what's shown, as after something done on the page or the bell. */
export function updateHouseholdState(
  change: (state: HouseholdState) => HouseholdState,
) {
  if (loaded.status !== 'ready') return
  version += 1
  show({ status: 'ready', state: change(loaded.state) })
}

// Whether members and invitations together are at the limit, as the API says
const atLimit = (household: Household) =>
  household.members.length + household.invites.length >=
  HOUSEHOLD_LIMITS.members

/**
 * Changes the person's household as shown, as after someone's removed,
 * keeping whether it's full right until it's loaded again.
 */
export function updateHousehold(change: (household: Household) => Household) {
  updateHouseholdState(state => {
    if (!state.household) return state
    const household = change(state.household)
    return { ...state, household: { ...household, full: atLimit(household) } }
  })
}

/** Forgets what was loaded, as when the person signs out. */
export function resetHouseholdState() {
  version += 1
  loading = undefined
  show(LOADING)
}

/**
 * The person's household and invitations as loaded here, without loading
 * them, for what follows changes to them while something else shows them,
 * as the bell does.
 */
export function useLoadedHouseholdState(): LoadedHousehold {
  return useSyncExternalStore(
    subscribe,
    () => loaded,
    () => LOADING,
  )
}

/**
 * The person's household, invitations and notices, loaded when it's first
 * shown and again when the tab comes back into view, as after an invitation
 * arrives or someone plans meals for the household.
 */
export function useHouseholdState(): LoadedHousehold {
  const current = useLoadedHouseholdState()

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadHouseholdState()
    }

    loadHouseholdState()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  return current
}
