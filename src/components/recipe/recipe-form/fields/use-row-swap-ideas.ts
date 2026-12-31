import { useState } from 'react'
import { SWAP_IDEA_LIMITS } from '@/constants'
import type { RowSwapIdeasOptions } from './types'
import type { SwapAnswers } from '../../swap-ideas/types'

/**
 * The swap ideas under the ingredient rows of a saved recipe: one row's at a
 * time, opened from its menu, on the rows whose lines AI is sent, and closed
 * with focus going back to that menu's button. A row's kept by its field's
 * id, so its panel stays with it as rows around it move. The answers its
 * panels get are kept while the form's open, so going back to one asks
 * nothing. They're by the saved line's place, which a panel asks about,
 * and shows the answer for, only while its row is there with that line's
 * words.
 */
export function useRowSwapIdeas({ recipeId, listRef }: RowSwapIdeasOptions) {
  const [openRow, setOpenRow] = useState<string>()
  const [answers] = useState<SwapAnswers>(() => new Map())

  return {
    answers,
    /** Whether the row whose field's id is `id` has its swap ideas open. */
    isOpen: (id: string) => openRow === id,
    /**
     * Opens the swap ideas of the row at `index`, whose field's id is `id`;
     * none without a saved recipe, past the lines AI is sent, or while
     * they're open.
     */
    opener: (index: number, id: string) =>
      recipeId !== undefined && index < SWAP_IDEA_LIMITS.lines && openRow !== id
        ? () => setOpenRow(id)
        : undefined,
    /** Closes them, focusing the More button of the row at `index`. */
    close: (index: number) => {
      setOpenRow(undefined)
      const menus =
        listRef.current?.querySelectorAll<HTMLElement>('[data-row-menu]')
      menus?.[index]?.focus()
    },
  }
}
