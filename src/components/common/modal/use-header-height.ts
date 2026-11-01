import { useEffect, useRef, useState } from 'react'

// Until the header has been measured
const INITIAL_HEADER_HEIGHT_PX = 52

/** The modal header's height, kept up to date as it resizes. */
export function useHeaderHeight(headerClassName: string) {
  const headerRef = useRef<HTMLDivElement>(null)
  const [headerHeight, setHeaderHeight] = useState(INITIAL_HEADER_HEIGHT_PX)

  useEffect(() => {
    if (!headerRef.current) return

    const updateHeaderHeight = () => {
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight)
      }
    }

    updateHeaderHeight()

    const resizeObserver = new ResizeObserver(updateHeaderHeight)
    resizeObserver.observe(headerRef.current)

    return () => {
      resizeObserver.disconnect()
    }
  }, [headerClassName])

  return { headerRef, headerHeight }
}
