import { useEffect, useRef } from 'react'

// The checkboxes of the rows shown, in the order they're shown, and not the
// page's other checkboxes, as the Just for me switch
const CHECKBOXES = 'li input[type="checkbox"]'

// Where a row is among the rows shown
function rowIndex(page: HTMLElement | null, row: Element | null) {
  const box = row?.querySelector(CHECKBOXES)
  const boxes = [...(page?.querySelectorAll(CHECKBOXES) ?? [])]
  return box ? boxes.indexOf(box) : -1
}

/**
 * Where focus goes once something's removed from the list, as its row goes
 * with it. `removing` is told of the button that removed it, as it does.
 */
export function useRemovalFocus() {
  const page = useRef<HTMLDivElement>(null)
  const addField = useRef<HTMLInputElement>(null)
  const doneToggle = useRef<HTMLButtonElement>(null)
  const removedAt = useRef<number>(undefined)

  // After something's removed, focus moves to the next row's checkbox, or
  // the one before, or to what's checked off when it's tucked away, or to
  // adding once nothing's left
  useEffect(() => {
    const index = removedAt.current
    if (index === undefined) return
    removedAt.current = undefined
    const boxes = page.current?.querySelectorAll<HTMLInputElement>(CHECKBOXES)
    const next = boxes?.[Math.min(index, boxes.length - 1)]
    ;(next ?? doneToggle.current ?? addField.current)?.focus()
  })

  const removing = (button: HTMLButtonElement) => {
    removedAt.current = rowIndex(page.current, button.closest('li'))
  }

  return { page, addField, doneToggle, removing }
}
