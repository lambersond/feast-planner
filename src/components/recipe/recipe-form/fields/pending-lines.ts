import { createContext, use, useEffect } from 'react'

/**
 * How to add the lines typed in each of a recipe form's open Add several
 * panels, so saving the recipe can add them first, rather than lose them.
 */
export const PendingLinesContext = createContext<Set<VoidFunction> | undefined>(
  undefined,
)

/** Adds every Add several panel's lines that are still waiting to be added. */
export function addPendingLines(pending: Set<VoidFunction>) {
  // Gone through as they are now, as each panel that adds its lines closes
  const adds = [...pending]
  for (const add of adds) add()
}

/**
 * Has the recipe form add a panel's lines on saving, with `add`, while there
 * are any to add.
 */
export function useAddOnSave(add: VoidFunction | undefined) {
  const pending = use(PendingLinesContext)

  useEffect(() => {
    if (!pending || !add) return
    pending.add(add)
    return () => {
      pending.delete(add)
    }
  }, [pending, add])
}
