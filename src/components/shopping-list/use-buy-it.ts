import { useEffect, useRef, useState } from 'react'
import { BUY_IT_NAME, CHECKBOXES, FAILED } from './constants'
import {
  backInPantry,
  boughtMessage,
  lineId,
  outOfPantry,
  withPantry,
} from './utils'
import { isAppOffline } from '@/utils/connectivity-store'
import { errorMessage } from '@/utils/error-message'
import { addToPantry, removeFromPantry, stillHave } from '@/utils/pantry-api'
import { asTheyWere, keepUses, seenToday } from '@/utils/pantry-items'
import type {
  AtHomeRow,
  Bought,
  BuyItOptions,
  ListItem,
  OnStillHave,
} from './types'

// The At home rows' Buy it buttons
const BUY_IT = `button[name="${BUY_IT_NAME}"]`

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
  isAppOffline()
    ? FAILED.buyItOffline
    : errorMessage(error, FAILED.pantryChange)

// The Buy it of the row with this key
const buyItOf = (page: HTMLElement | null, key: string) =>
  buyItButtons(page).find(({ value }) => value === key)

/**
 * Buy it, which takes what an At home row matched out of the pantry, so it
 * moves to what's to buy at once, and back, saying why, when that can't be
 * saved; Undo, which puts it back in the pantry as it was; and Still have,
 * which says the pantry still has what meals used, so the row's note goes
 * at once, and comes back, saying why, when that can't be saved. Focus goes
 * to the next row's Buy it, or the one before, or after the last to the
 * line that moved; after Undo, to the row's Buy it once it's back; after
 * Still have, to the row's Buy it, as the row stays. The lists and the
 * pantry load again once each change settles.
 */
export function useBuyIt({
  pantry,
  today,
  setLoaded,
  catchUp,
  page,
}: BuyItOptions) {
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

  // Puts back what Buy it last took out, with its own day and whether it
  // was always here, once taking it out is saved, so the two can't arrive
  // the other way round. Its key is the row's, so one thing puts the row
  // back. The meals that used what's shown, and it, still do.
  const undo =
    bought &&
    (async () => {
      const [item] = bought.taken
      setUndoing(true)
      setError(undefined)
      try {
        if ((await bought.saved) && item) {
          const { items } = await addToPantry(
            [item.name],
            item.seenOn,
            item.always,
          )
          focusNext.current = () => buyItOf(page.current, bought.key)
          const kept = outOfPantry([...takenOut.current])(items)
          setLoaded(shown =>
            withPantry(shown, before =>
              keepUses(kept, [...before, ...bought.taken]),
            ),
          )
          setBought(current => (current === bought ? undefined : current))
          catchUp()
        }
      } catch (error_) {
        setError(errorMessage(error_, FAILED.pantryChange))
      }
      setUndoing(false)
    })

  // The note goes at once, and back as it was if that can't be saved
  const stillHere: OnStillHave = async row => {
    const before =
      pantry?.items.filter(item => row.pantryIds.includes(item.id)) ?? []
    focusNext.current = () => buyItOf(page.current, row.key)
    setError(undefined)
    setLoaded(shown => withPantry(shown, seenToday(row.pantryIds, today)))
    try {
      await stillHave(row.pantryIds, today)
      catchUp()
    } catch (error_) {
      setLoaded(shown => withPantry(shown, asTheyWere(before)))
      setError(errorMessage(error_, FAILED.pantryChange))
    }
  }

  return {
    message: bought?.message,
    error,
    undoing,
    buy,
    undo,
    stillHave: stillHere,
  }
}
