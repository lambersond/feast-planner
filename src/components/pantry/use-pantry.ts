import { useEffect, useRef, useState } from 'react'
import { USED_UP_NAME } from './constants'
import { useRowFocus } from './use-row-focus'
import { alwaysAs, putBack, sharedWith, toCheck, without } from './utils'
import { useHouseholdState } from '@/hooks/household-state'
import { usePlanToLoad } from '@/hooks/plan-scope'
import { useNow } from '@/hooks/use-now'
import { isAppOffline } from '@/utils/connectivity-store'
import { errorMessage } from '@/utils/error-message'
import { toDateKey } from '@/utils/meal-schedule'
import {
  addToPantry,
  fetchPantry,
  removeFromPantry,
  setAlways as saveAlways,
  stillHave as saveStillHave,
} from '@/utils/pantry-api'
import { asTheyWere, keepUses, seenToday } from '@/utils/pantry-items'
import { addedMessage, removedMessage } from '@/utils/pantry-messages'
import type {
  AddOutcome,
  ItemsChange,
  LoadedPantry,
  Said,
  SetAlways,
  StillHave,
} from './types'
import type { PantryAdded, PantryItem } from '@/schemas/types'

const NOT_LOADED =
  'Your pantry couldn’t be loaded. Refresh the page to try again.'
const NOT_SAVED = 'That couldn’t be saved. Try again.'

// The rows' Used up buttons, in the order they show
const USED_UP = `button[name="${USED_UP_NAME}"]`

// How long after the last change the pantry loads again, quietly
const CATCH_UP_MS = 2000

/**
 * The pantry the person uses, their household's when they're in one, and
 * the changes made to it: adding things, saying what was added, and taking
 * one out, which goes at once and comes back if that can't be saved, with
 * Undo to put it back as it was; and saying things meals used are still
 * here, or always are, which shows at once too. It loads with the browser's
 * day, and again when the tab comes back into view, as after someone else
 * in the household changed it, when the person joins or leaves a
 * household, and quietly once changes settle. Changing it needs a
 * connection.
 */
export function usePantry() {
  const today = toDateKey(useNow())
  const { householdChanges } = usePlanToLoad()
  const household = useHouseholdState()
  const [loaded, setLoaded] = useState<LoadedPantry>({ status: 'loading' })
  const [said, setSaid] = useState<Said>()
  const [error, setError] = useState<string>()
  const [undoing, setUndoing] = useState(false)
  const fieldRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  // Focus goes to that row's Used up, as the next row's once one's taken
  // out, or the one before after the last, or to adding once none are left
  const focusAt = useRowFocus(listRef, USED_UP, fieldRef)
  // Counts each change as it starts and once it's settled, so a load that
  // started before doesn't show the pantry as it was before it
  const changes = useRef(0)
  // What's been taken out here, so a change's answer made before it was
  // taken out, as an add's sent just before, can't show it again. Ids
  // aren't used again, so these are never back.
  const takenOut = useRef(new Set<number>())
  // Has the pantry load again quietly once changes settle
  const catchUpLater = useRef<VoidFunction>(undefined)
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    let cancelled = false
    const load = async (quietly: boolean) => {
      const before = changes.current
      try {
        const pantry = await fetchPantry(today)
        // Offline, what loads quietly is the copy saved before, which is
        // no newer than what shows
        const copySaved = quietly && isAppOffline()
        if (!cancelled && !copySaved && changes.current === before) {
          setLoaded({ status: 'ready', pantry })
        }
      } catch (error_) {
        // Loading again quietly keeps the pantry shown
        if (cancelled || quietly) return
        setLoaded({
          status: 'error',
          message: errorMessage(error_, NOT_LOADED),
        })
      }
    }
    // Once changes settle, or as the page is left or hidden, the pantry
    // loads again, so the copy the service worker saves of it, which the
    // shopping list shows offline, has them
    const catchUpNow = () => {
      if (waiting.current === undefined) return
      clearTimeout(waiting.current)
      waiting.current = undefined
      void load(true)
    }
    catchUpLater.current = () => {
      clearTimeout(waiting.current)
      waiting.current = setTimeout(catchUpNow, CATCH_UP_MS)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(true)
      else catchUpNow()
    }

    void load(false)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      catchUpNow()
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [today, householdChanges])

  const pantry = loaded.status === 'ready' ? loaded.pantry : undefined
  const known =
    household.status === 'ready' ? household.state.household : undefined

  // Sends a change, counting it as it starts and once it's settled, when
  // the pantry's to load again
  const counted = async <T>(change: Promise<T>) => {
    changes.current += 1
    try {
      return await change
    } finally {
      changes.current += 1
      catchUpLater.current?.()
    }
  }

  const changeItems = (change: ItemsChange) => {
    setLoaded(shown =>
      shown.status === 'ready'
        ? {
            status: 'ready',
            pantry: { ...shown.pantry, items: change(shown.pantry.items) },
          }
        : shown,
    )
  }

  // The pantry as a change returns it, but for what's been taken out here,
  // with the meals that used what's shown, or `known`, kept, as a change's
  // answer doesn't say
  const show = ({ items, scope }: PantryAdded, known: PantryItem[] = []) => {
    const kept = items.filter(item => !takenOut.current.has(item.id))
    setLoaded(shown => {
      const before = shown.status === 'ready' ? shown.pantry.items : []
      const uses = keepUses(kept, [...before, ...known])
      return { status: 'ready', pantry: { items: uses, scope } }
    })
  }

  /**
   * Adds things, as the person named them, saying what was added and what
   * was there already, or why it couldn't be, and answering the same.
   */
  const add = async (names: string[]): Promise<AddOutcome> => {
    setSaid(undefined)
    setError(undefined)
    try {
      const result = await counted(addToPantry(names, today))
      show(result)
      setSaid({ message: addedMessage(result.added, result.already) })
      return { ok: true }
    } catch (error_) {
      const message = errorMessage(error_, NOT_SAVED)
      setError(message)
      return { ok: false, message }
    }
  }

  // Out at once, and back where it was if that can't be saved
  const takeOut = (item: PantryItem) => {
    setError(undefined)
    takenOut.current.add(item.id)
    changeItems(without(item.id))
    const saved = counted(removeFromPantry(item.id)).then(
      () => true,
      (error_: unknown) => {
        takenOut.current.delete(item.id)
        changeItems(putBack(item))
        // It's back, so there's nothing to undo
        setSaid(current =>
          current?.removed?.item === item ? undefined : current,
        )
        setError(errorMessage(error_, NOT_SAVED))
        return false
      },
    )
    setSaid({ message: removedMessage(item.name), removed: { item, saved } })
  }

  // Used up on a row, with focus on the next row's
  const remove = (item: PantryItem) => {
    focusAt.current = pantry?.items.findIndex(other => other.id === item.id)
    takeOut(item)
  }

  // A change to things, shown at once, and as they were, saying why, if it
  // can't be saved
  const changeAtOnce = async (
    ids: number[],
    change: ItemsChange,
    save: () => Promise<void>,
  ) => {
    const before = pantry?.items.filter(item => ids.includes(item.id)) ?? []
    setError(undefined)
    changeItems(change)
    try {
      await counted(save())
    } catch (error_) {
      changeItems(asTheyWere(before))
      setError(errorMessage(error_, NOT_SAVED))
    }
  }

  /** Says things are still here, so the meals that flagged them no longer do. */
  const stillHave: StillHave = ids =>
    changeAtOnce(ids, seenToday(ids, today), () => saveStillHave(ids, today))

  /** Says something is always here, as salt is, or not. */
  const setAlways: SetAlways = (id, always) =>
    changeAtOnce([id], alwaysAs(id, always), () => saveAlways(id, always))

  const removed = said?.removed
  // Puts back what was last taken out, with its own day and whether it was
  // always here, once taking it out is saved, so the two can't arrive the
  // other way round. The meals that used it still do.
  const undo =
    removed &&
    (async () => {
      setUndoing(true)
      setError(undefined)
      const { item } = removed
      try {
        if (await removed.saved) {
          const result = await counted(
            addToPantry([item.name], item.seenOn, item.always),
          )
          focusAt.current = result.items.findIndex(
            other => other.key === item.key,
          )
          show(result, [item])
          setSaid(current =>
            current?.removed === removed ? undefined : current,
          )
        }
      } catch (error_) {
        setError(errorMessage(error_, NOT_SAVED))
      }
      setUndoing(false)
    })

  return {
    today,
    loading: loaded.status === 'loading',
    notLoaded: loaded.status === 'error' ? loaded.message : undefined,
    items: pantry?.items,
    // What meals used since anyone last said it was here
    checking: pantry ? toCheck(pantry.items) : [],
    sharedWith: pantry && sharedWith(pantry.scope, known),
    status: said?.message ?? '',
    error,
    undoing,
    refs: { field: fieldRef, list: listRef },
    add,
    remove,
    takeOut,
    undo,
    stillHave,
    setAlways,
  }
}
