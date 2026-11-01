import { useEffect, useRef } from 'react'

/**
 * Moves focus once the page has rendered a change, as when a meal leaves it
 * and its buttons go with it. What's returned asks for that with a target,
 * which `find` turns into the element to focus once the page has rendered.
 */
export function useFocusAfterRender<T>(
  find: (target: T) => HTMLElement | null | undefined,
) {
  const pending = useRef<T>(undefined)

  useEffect(() => {
    const target = pending.current
    if (target === undefined) return
    pending.current = undefined
    find(target)?.focus()
  })

  return (target: T) => {
    pending.current = target
  }
}
