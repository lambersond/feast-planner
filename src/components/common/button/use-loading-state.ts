import { useRef, useState } from 'react'
import type { LoadingState } from './types'

/**
 * Where a button is with what it runs: loading while it runs, then loaded
 * for `loadedDurationMs` before it goes back to idle.
 */
export function useLoadingState(loadedDurationMs: number) {
  const timerRef = useRef<NodeJS.Timeout | undefined>(undefined)
  const [loadingState, setLoadingState] = useState<LoadingState>('idle')

  const startLoading = () => setLoadingState('loading')
  const resetLoading = () => setLoadingState('idle')

  const showLoaded = () => {
    setLoadingState('loaded')

    clearTimeout(timerRef.current)

    timerRef.current = setTimeout(() => {
      setLoadingState('idle')
    }, loadedDurationMs)
  }

  return { loadingState, startLoading, showLoaded, resetLoading }
}
