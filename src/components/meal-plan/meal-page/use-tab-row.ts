import { useCallback, useEffect, useRef, useState } from 'react'
import { edgesWithMore, scrollToShow } from './utils'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { RowEdges } from './types'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

/**
 * A row of tabs that scrolls sideways where it doesn't fit, as on phones:
 * the tab chosen is scrolled into view as the page opens, and slides into
 * view whenever it, or the tabs' order, `shown`, changes; and `edges` says
 * which ends have more tabs past them, to fade, as it's scrolled and as
 * the screen changes size. `rowRef` goes on the row, which is what the
 * tabs are placed in, and `onScroll` on it too.
 */
export function useTabRow(shown: string) {
  const rowRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState<RowEdges>()
  const reducedMotion = useMediaQuery(REDUCED_MOTION)
  // The page opens where it is; after that, it slides
  const opened = useRef(false)

  const onScroll = useCallback(() => {
    if (rowRef.current) setEdges(edgesWithMore(rowRef.current))
  }, [])

  useEffect(() => {
    const row = rowRef.current
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]')
    const left = row && tab ? scrollToShow(tab, row) : undefined
    if (row && left !== undefined) {
      const slide = opened.current && !reducedMotion
      row.scrollTo({ left, behavior: slide ? 'smooth' : 'auto' })
    }
    opened.current = true
    onScroll()
  }, [shown, reducedMotion, onScroll])

  useEffect(() => {
    globalThis.addEventListener('resize', onScroll)
    return () => globalThis.removeEventListener('resize', onScroll)
  }, [onScroll])

  return { rowRef, edges, onScroll }
}
