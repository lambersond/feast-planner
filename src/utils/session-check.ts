// Whether who's signed in couldn't be checked, for want of a connection,
// leaving next-auth to take the person for signed out, which it doesn't
// check again by itself: it's not known till it's checked online
let unchecked = false
const listeners = new Set<VoidFunction>()

/** Whether who's signed in couldn't be checked, for want of a connection. */
export const isSessionUnchecked = () => unchecked

/** Notes whether who's signed in couldn't be checked, or now has been. */
export function noteSessionUnchecked(next: boolean) {
  if (next === unchecked) return
  unchecked = next
  for (const listener of listeners) listener()
}

/** Calls `listener` as whether who's signed in was checked changes. */
export function subscribeToSessionCheck(listener: VoidFunction) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
