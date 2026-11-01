import { useSyncExternalStore } from 'react'

// What phone this is doesn't change while the page is open, and pages
// render on the server before it's known
const stop = () => {}
const subscribe = () => stop
const onServer = () => false

// Android, where an installed app goes on the Apps screen
export function useOnAndroid() {
  return useSyncExternalStore(
    subscribe,
    () => /Android/.test(navigator.userAgent),
    onServer,
  )
}
