import { useEffect, useRef } from 'react'

/**
 * Keeps focus in place as picks are taken out: `removePick` and
 * `clearPicks` do what `remove` and `clear` do, then move focus. Give
 * `list` to the list of picks and `pickButton` to the button that picks
 * meals.
 */
export function usePickFocus(
  remove: (index: number) => void,
  clear: VoidFunction,
) {
  const pickButton = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const removedAt = useRef<number>(undefined)

  // After a meal is removed, focus moves to the next one's Remove button, or
  // back to picking when none are left
  useEffect(() => {
    const index = removedAt.current
    if (index === undefined) return
    removedAt.current = undefined
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>(
      'button[aria-label^="Remove "]',
    )
    const next = buttons?.[Math.min(index, buttons.length - 1)]
    ;(next ?? pickButton.current)?.focus()
  })

  const removePick = (index: number) => {
    removedAt.current = index
    remove(index)
  }

  const clearPicks = () => {
    clear()
    pickButton.current?.focus()
  }

  return { pickButton, list, removePick, clearPicks }
}
