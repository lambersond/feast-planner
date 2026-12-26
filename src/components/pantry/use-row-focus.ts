import { type RefObject, useEffect, useRef } from 'react'

/**
 * Moves focus among a list's rows once they show, as after one's answered
 * or taken out: to the button `selector` finds in the row at the index set,
 * or in the last row when there are fewer, or else to `fallback`. Gives the
 * index to set.
 */
export function useRowFocus(
  listRef: RefObject<HTMLElement | null>,
  selector: string,
  fallback?: RefObject<HTMLElement | null>,
) {
  const focusAt = useRef<number>(undefined)

  useEffect(() => {
    const index = focusAt.current
    if (index === undefined) return
    focusAt.current = undefined
    const buttons = listRef.current?.querySelectorAll<HTMLElement>(selector)
    const row = buttons?.[Math.min(index, buttons.length - 1)]
    ;(row ?? fallback?.current)?.focus()
  })

  return focusAt
}
