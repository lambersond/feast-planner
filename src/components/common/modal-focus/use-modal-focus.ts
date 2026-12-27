import { useEffect, useRef, useState } from 'react'
import { keepFocusInside } from './utils'

// Open modals and drawers, newest last, so Escape only closes the one on top
const openModals: string[] = []

/**
 * Keeps focus and the keyboard in an open modal or drawer: focus moves into
 * the panel the returned ref is on, Tab stays inside it, and Escape closes it.
 */
export function useModalFocus(id: string, onClose: VoidFunction) {
  const panelRef = useRef<HTMLDivElement>(null)
  // Read on the first render, before anything inside the modal takes focus
  const [opener] = useState(() =>
    typeof document === 'undefined' ? undefined : document.activeElement,
  )

  // Focus moves into the modal, and back to what opened it on close
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    openModals.push(id)
    if (!panel.contains(document.activeElement)) panel.focus()

    return () => {
      const index = openModals.lastIndexOf(id)
      if (index !== -1) openModals.splice(index, 1)
      // Strict Mode reruns effects with the modal still on the page
      if (!panel.isConnected && opener instanceof HTMLElement) opener.focus()
    }
  }, [id, opener])

  // The modal on top handles Escape, unless something inside used it, and
  // Tab. Listening on the document catches keys pressed when focus fell out.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const panel = panelRef.current
      if (!panel || openModals.at(-1) !== id) return

      if (event.key === 'Tab') keepFocusInside(panel, event)
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      onClose()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [id, onClose])

  return panelRef
}
