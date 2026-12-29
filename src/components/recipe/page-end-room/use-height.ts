import { type RefObject, useEffect, useState } from 'react'

/**
 * How tall an element is, in pixels, kept up to date as it changes size,
 * as when its text wraps on a narrow screen or a message shows in it.
 */
export function useHeight(element: RefObject<HTMLElement | null>) {
  const [height, setHeight] = useState(0)

  useEffect(() => {
    const node = element.current
    if (!node) return

    const observer = new ResizeObserver(() => setHeight(node.offsetHeight))
    observer.observe(node)
    return () => observer.disconnect()
  }, [element])

  return height
}
