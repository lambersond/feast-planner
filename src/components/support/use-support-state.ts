import { useCallback, useEffect, useState } from 'react'
import { fetchSupport } from './support-api'
import { errorMessage } from '@/utils/error-message'
import type { SupportStateControls } from './types'
import type { SupportState } from '@/schemas/types'

/**
 * Whether, and at what tier, the person supports Feast Planner, looked up
 * once it's `enabled`, as once they're signed in, or why it couldn't be.
 */
export function useSupportState(enabled: boolean): SupportStateControls {
  const [support, setSupport] = useState<SupportState>()
  const [loadError, setLoadError] = useState<string>()

  useEffect(() => {
    if (!enabled) return
    let current = true
    fetchSupport()
      .then(loaded => {
        if (current) setSupport(loaded)
      })
      .catch(error_ => {
        if (current) setLoadError(errorMessage(error_, ''))
      })
    return () => {
      current = false
    }
  }, [enabled])

  const reload = useCallback(
    () =>
      fetchSupport().then(
        loaded => {
          setSupport(loaded)
          setLoadError(undefined)
        },
        () => {},
      ),
    [],
  )

  return { support, loadError, reload }
}
