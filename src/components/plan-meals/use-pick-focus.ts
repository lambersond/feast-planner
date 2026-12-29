import { useEffect, useRef } from 'react'
import type { RecipeSummary } from '@/schemas/types'

/**
 * Keeps focus in place as picks are taken out or more are added:
 * `removePick`, `clearPicks` and `fillPicks` do what `remove`, `clear` and
 * `fill` do, then move focus. Give `list` to the list of picks and
 * `pickButton` to the button that picks meals.
 */
export function usePickFocus(
  remove: (index: number) => void,
  clear: VoidFunction,
  fill: (pool: RecipeSummary[]) => void,
) {
  const pickButton = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const removedAt = useRef<number>(undefined)
  const addedAt = useRef<number>(undefined)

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

  // After more meals are picked, focus moves to the first one added's day
  useEffect(() => {
    const index = addedAt.current
    if (index === undefined) return
    addedAt.current = undefined
    const days = list.current?.querySelectorAll<HTMLSelectElement>(
      'select[aria-label^="Day for "]',
    )
    days?.[index]?.focus()
  })

  const removePick = (index: number) => {
    removedAt.current = index
    remove(index)
  }

  const clearPicks = () => {
    clear()
    pickButton.current?.focus()
  }

  // The meals added follow the ones already in the list
  const fillPicks = (pool: RecipeSummary[]) => {
    addedAt.current = list.current?.children.length ?? 0
    fill(pool)
  }

  return { pickButton, list, removePick, clearPicks, fillPicks }
}
