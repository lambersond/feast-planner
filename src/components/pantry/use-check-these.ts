import { useRef } from 'react'
import { STILL_HAVE_NAME } from './constants'
import { stillHaveAllLabel } from './utils'
import { useRowFocus } from '@/hooks/use-row-focus'
import { usesPhrase } from '@/utils/pantry-messages'
import type { CheckRow, CheckTheseProps } from './types'

// The rows' Still have buttons, in the order they show
const STILL_HAVE = `button[name="${STILL_HAVE_NAME}"]`

/**
 * The Check these card's rows, each with what used it and its answers:
 * Still have, Used up and Always have, each of which takes the row off the
 * card; and Still have all, which answers every row. Once a row's
 * answered, focus goes to the next row's Still have, or the one before
 * after the last; once the card goes with it, to the Pantry heading. That
 * moves first, while the button that had focus is still there to leave.
 */
export function useCheckThese({
  items,
  today,
  headingRef,
  onStillHave,
  onUsedUp,
  onAlways,
}: CheckTheseProps) {
  const listRef = useRef<HTMLUListElement>(null)
  // Where among the rows focus goes once they show, as after one's answered
  const focusAt = useRowFocus(listRef, STILL_HAVE)

  const answered = (index: number, answer: VoidFunction) => () => {
    if (items.length === 1) headingRef.current?.focus()
    else focusAt.current = index
    answer()
  }

  const rows: CheckRow[] = items.map((item, index) => ({
    item,
    uses: usesPhrase(item.usedIn ?? [], today),
    stillHave: answered(index, () => void onStillHave([item.id])),
    usedUp: answered(index, () => onUsedUp(item)),
    always: answered(index, () => void onAlways(item.id, true)),
  }))

  const stillHaveAll = () => {
    headingRef.current?.focus()
    void onStillHave(items.map(({ id }) => id))
  }

  return {
    listRef,
    rows,
    allLabel: stillHaveAllLabel(items.length),
    stillHaveAll,
  }
}
