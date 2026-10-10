import { useEffect, useState } from 'react'

/**
 * The current time, updated every minute and when the tab comes back into
 * view, so what's coming up stays right on a page left open.
 */
export function useNow(interval = 60_000) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const tick = () => setNow(new Date())
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }

    const timer = setInterval(tick, interval)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [interval])

  return now
}
