import { useEffect, useRef, useState } from 'react'
import { BUY_IT_NAME, FAILED } from './constants'
import {
  backInPantry,
  boughtMessage,
  lineId,
  outOfPantry,
  withPantry,
} from './utils'
import { isAppOffline } from '@/utils/connectivity-store'
import { errorMessage } from '@/utils/error-message'
import { addToPantry, removeFromPantry } from '@/utils/pantry-api'
import type { AtHomeRow, Bought, BuyItOptions, ListItem } from './types'

// The At home rows' Buy it buttons, and the checkboxes of the rows to buy
// and checked off
const BUY_IT = `button[name="${BUY_IT_NAME}"]`
const CHECKBOXES = 'li input[type="checkbox"]'

// What a selector finds on the page, in the order it shows
const allOn = <T extends HTMLElement>(
  page: HTMLElement | null,
  selector: string,
) => [...(page?.querySelectorAll<T>(selector) ?? [])]

const buyItButtons = (page: HTMLElement | null) =>
  allOn<HTMLButtonElement>(page, BUY_IT)

// A line's checkbox, where it shows first, as under To buy
const checkboxOf = (page: HTMLElement | null, line: ListItem | undefined) =>
  line &&
  allOn<HTMLInputElement>(page, CHECKBOXES).find(
    ({ value }) => value === lineId(line),
  )

// Why Buy it couldn't take something out. Offline, the list can still
// have it, though the pantry can't change.
const notBought = (error: unknown) =>
  isAppOffline() ? FAILED.buyItOffline : errorMessage(error, FAILED.buyIt)

/**
 * Buy it, which takes what an At home row matched out of the pantry, so it
 * moves to what's to buy at once, and back, saying why, when that can't be
 * saved; and Undo, which puts it back in the pantry as it was. Focus goes
 * to the next row's Buy it, or the one before, or after the last to the
 * line that moved; after Undo, to the row's Buy it once it's back. The
 * lists and the pantry load again once each change settles.
 */
export function useBuyIt({ pantry, setLoaded, catchUp, page }: BuyItOptions) {
  const [bought, setBought] = useState<Bought>()
  const [error, setError] = useState<string>()
  const [undoing, setUndoing] = useState(false)
  // What focus goes to once the rows show as changed
  const focusNext = useRef<() => HTMLElement | null | undefined>(undefined)
  // What Buy it has taken out of the pantry, so Undo's answer, made before
  // the next Buy it took something out, can't put that back. Ids aren't
  // used again, so these are never back.
  const takenOut = useRef(new Set<number>())

  useEffect(() => {
    const next = focusNext.current
    if (!next) return
    focusNext.current = undefined
    next()?.focus()
  })

  // Out of the pantry at once, and back if that can't be saved
  const buy = (row: AtHomeRow, button: HTMLButtonElement) => {
    const taken =
      pantry?.items.filter(item => row.pantryIds.includes(item.id)) ?? []
    const at = buyItButtons(page.current).indexOf(button)
    focusNext.current = () => {
      const buttons = buyItButtons(page.current)
      return (
        buttons[Math.min(at, buttons.length - 1)] ??
        checkboxOf(page.current, row.lines[0])
      )
    }
    setError(undefined)
    for (const id of row.pantryIds) takenOut.current.add(id)
    setLoaded(shown => withPantry(shown, outOfPantry(row.pantryIds)))
    const saved = Promise.all(
      row.pantryIds.map(id => removeFromPantry(id)),
    ).then(
      () => {
        catchUp()
        return true
      },
      (error_: unknown) => {
        for (const id of row.pantryIds) takenOut.current.delete(id)
        setLoaded(shown => withPantry(shown, backInPantry(taken)))
        // It's back, so there's nothing to undo
        setBought(current => (current?.taken === taken ? undefined : current))
        setError(notBought(error_))
        return false
      },
    )
    setBought({ key: row.key, message: boughtMessage(row.name), taken, saved })
  }

  // Puts back what Buy it last took out, with its own day, once taking it
  // out is saved, so the two can't arrive the other way round. Its key is
  // the row's, so one thing puts the row back.
  const undo =
    bought &&
    (async () => {
      const [item] = bought.taken
      setUndoing(true)
      setError(undefined)
      try {
        if ((await bought.saved) && item) {
          const { items } = await addToPantry([item.name], item.seenOn)
          focusNext.current = () =>
            buyItButtons(page.current).find(({ value }) => value === bought.key)
          const kept = outOfPantry([...takenOut.current])(items)
          setLoaded(shown => withPantry(shown, () => kept))
          setBought(current => (current === bought ? undefined : current))
          catchUp()
        }
      } catch (error_) {
        setError(errorMessage(error_, FAILED.buyIt))
      }
      setUndoing(false)
    })

  return { message: bought?.message, error, undoing, buy, undo }
}
