import { type RefObject, useEffect, useRef } from 'react'

/**
 * Moves focus among a list's rows once they show, as after one's answered
 * or taken out: to what `selector` finds in the row at the index set, or in
 * the last row when there are fewer, or else to what `fallback` gives. Gives
 * the index to set.
 */
export function useRowFocus(
  listRef: RefObject<HTMLElement | null>,
  selector: string,
  fallback?: () => HTMLElement | null | undefined,
) {
  const focusAt = useRef<number>(undefined)

  useEffect(() => {
    const index = focusAt.current
    if (index === undefined) return
    focusAt.current = undefined
    const rows = listRef.current?.querySelectorAll<HTMLElement>(selector)
    const row = rows?.[Math.min(index, rows.length - 1)]
    ;(row ?? fallback?.())?.focus()
  })

  return focusAt
}
