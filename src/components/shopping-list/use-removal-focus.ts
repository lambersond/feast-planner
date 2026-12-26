import { useRef } from 'react'
import { CHECKBOXES } from './constants'
import { useRowFocus } from '@/hooks/use-row-focus'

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
  // After something's removed, focus moves to the next row's checkbox, or
  // the one before, or to what's checked off when it's tucked away, or to
  // adding once nothing's left
  const removedAt = useRowFocus(
    page,
    CHECKBOXES,
    () => doneToggle.current ?? addField.current,
  )

  const removing = (button: HTMLButtonElement) => {
    removedAt.current = rowIndex(page.current, button.closest('li'))
  }

  return { page, addField, doneToggle, removing }
}
