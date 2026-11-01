import { useCallback, useRef } from 'react'
import { installApp } from '@/components/install-app/install-state'

/**
 * Installing from a tap, with a ref for what's said in place of the
 * button, to take focus once the install dialog's closed.
 */
export function useInstallFocus() {
  // Once the install dialog's closed, focus goes to what's said in place of
  // the button, when the button's gone and taken focus with it. What's said
  // is drawn afresh for each state, so this runs as it's shown.
  const tapped = useRef(false)
  const takeFocus = useCallback((element: HTMLDivElement | null) => {
    if (!element || !tapped.current) return
    tapped.current = false
    const focused = document.activeElement
    if (!focused || focused === document.body) element.focus()
  }, [])

  const install = () => {
    tapped.current = true
    void installApp()
  }

  return { takeFocus, install }
}
