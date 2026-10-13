import { useCallback, useSyncExternalStore } from 'react'

// Pages render on the server before the screen is known
const onServer = () => false

/** Whether the screen matches a media query, such as "(min-width: 40rem)". */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: VoidFunction) => {
      const list = globalThis.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query],
  )

  return useSyncExternalStore(
    subscribe,
    () => globalThis.matchMedia(query).matches,
    onServer,
  )
}
