import { useEffect, useRef, useState } from 'react'
import { BUY_IT_NAME, CHECKBOXES, FAILED } from './constants'
import { boughtMessage, lineId, withPantry } from './utils'
import { useRowFocus } from '@/hooks/use-row-focus'
import { isAppOffline } from '@/utils/connectivity-store'
import { errorMessage } from '@/utils/error-message'
import { addToPantry, removeFromPantry, stillHave } from '@/utils/pantry-api'
import {
  afterAdd,
  asTheyWere,
  backInPantry,
  outOfPantry,
  seenToday,
} from '@/utils/pantry-items'
import type {
  AtHomeRow,
  Bought,
  BuyItOptions,
  ListItem,
  OnStillHave,
} from './types'
import type { PantryItem } from '@/schemas/types'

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

// Puts something back in the pantry as it was, with its own days
const putBackItem = (item: PantryItem) =>
  addToPantry([item.name], item.seenOn, item)

// Puts things back one after another, as each has its own days, answering
// as the last does: with the pantry that has them all
async function putBackAll([first, ...rest]: PantryItem[]) {
  let answer = await putBackItem(first)
  for (const item of rest) answer = await putBackItem(item)
  return answer
}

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
  countChange,
  page,
}: BuyItOptions) {
  const [bought, setBought] = useState<Bought>()
  const [error, setError] = useState<string>()
  const [undoing, setUndoing] = useState(false)
  // What focus goes to once the rows show as changed
  const focusNext = useRef<() => HTMLElement | null | undefined>(undefined)
  // After Buy it, the line that moved, whose checkbox focus goes to once
  // no row's left at home
  const moved = useRef<ListItem>(undefined)
  const focusAt = useRowFocus(page, BUY_IT, () =>
    checkboxOf(page.current, moved.current),
  )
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

  // Out of the pantry at once, and back if that can't be saved. Offline,
  // it stays, saying why, as the pantry can't change.
  const buy = (row: AtHomeRow, button: HTMLButtonElement) => {
    if (isAppOffline()) {
      setError(FAILED.buyItOffline)
      return
    }
    const taken =
      pantry?.items.filter(item => row.pantryIds.includes(item.id)) ?? []
    focusAt.current = buyItButtons(page.current).indexOf(button)
    moved.current = row.lines[0]
    setError(undefined)
    for (const id of row.pantryIds) takenOut.current.add(id)
    setLoaded(shown => withPantry(shown, outOfPantry(row.pantryIds)))
    const saved = countChange(
      Promise.all(row.pantryIds.map(id => removeFromPantry(id))),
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

  // Puts back everything Buy it last took out, each with its own days and
  // whether it was always here, once taking it out is saved, so the two
  // can't arrive the other way round. One at a time, as each has its own,
  // and the pantry's answer to the last is the pantry with them all. The
  // meals that used what's shown, and them, still do.
  const undo =
    bought &&
    (async () => {
      setUndoing(true)
      setError(undefined)
      try {
        if ((await bought.saved) && bought.taken.length > 0) {
          const { items } = await countChange(putBackAll(bought.taken))
          focusNext.current = () => buyItOf(page.current, bought.key)
          setLoaded(shown =>
            withPantry(shown, before =>
              afterAdd(items, takenOut.current, [...before, ...bought.taken]),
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
      await countChange(stillHave(row.pantryIds, today))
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
