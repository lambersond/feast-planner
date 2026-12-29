import { useEffect, useRef, useState } from 'react'
import { USED_UP_NAME } from './constants'
import { alwaysAs, datesAs, putBack, sharedWith, toCheck } from './utils'
import { PANTRY_LIMITS } from '@/constants'
import { useHouseholdState } from '@/hooks/household-state'
import { usePlanToLoad } from '@/hooks/plan-scope'
import { useNow } from '@/hooks/use-now'
import { useRowFocus } from '@/hooks/use-row-focus'
import { isAppOffline } from '@/utils/connectivity-store'
import { errorMessage } from '@/utils/error-message'
import { leftToAdd } from '@/utils/item-names'
import { toDateKey } from '@/utils/meal-schedule'
import {
  addToPantry,
  fetchPantry,
  PANTRY_NOT_LOADED as NOT_LOADED,
  PANTRY_NOT_SAVED as NOT_SAVED,
  removeFromPantry,
  setAlways as saveAlways,
  setDates as saveDates,
  stillHave as saveStillHave,
} from '@/utils/pantry-api'
import {
  afterAdd,
  asTheyWere,
  outOfPantry,
  seenToday,
} from '@/utils/pantry-items'
import { addedMessage, removedMessage } from '@/utils/pantry-messages'
import type {
  AddOutcome,
  AddToPantry,
  HaveIt,
  LoadedPantry,
  Said,
  Say,
  SetAlways,
  SetDates,
  StillHave,
} from './types'
import type { PantryAdded, PantryItem } from '@/schemas/types'
import type { PantryItemsChange } from '@/utils/types'

// The rows' Used up buttons, in the order they show
const USED_UP = `button[name="${USED_UP_NAME}"]`

// How long after the last change the pantry loads again, quietly
const CATCH_UP_MS = 2000

/**
 * The pantry the person uses, their household's when they're in one, and
 * the changes made to it: adding things, saying what was added, and taking
 * one out, which goes at once and comes back if that can't be saved, with
 * Undo to put it back as it was; saying things meals used are still here,
 * or always are, which shows at once too; and setting something's dates,
 * which shows once they're saved. What an add from the add field did, and
 * why it couldn't be done, is said under the field, apart from what's
 * pinned in sight: what was taken out, with Undo, what Have it and Plan it
 * did, and why a change to what's there couldn't be made. It loads with
 * the browser's day, and again when the tab comes back into view, as after
 * someone else in the household changed it, when the person joins or
 * leaves a household, and quietly once changes settle. Changing it needs a
 * connection.
 */
export function usePantry() {
  const today = toDateKey(useNow())
  const { householdChanges } = usePlanToLoad()
  const household = useHouseholdState()
  const [loaded, setLoaded] = useState<LoadedPantry>({ status: 'loading' })
  const [said, setSaid] = useState<Said>()
  // Why the last change to what's there couldn't be made, and why the
  // last add from the add field couldn't
  const [error, setError] = useState<string>()
  const [addError, setAddError] = useState<string>()
  const [undoing, setUndoing] = useState(false)
  const fieldRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  // Focus goes to that row's Used up, as the next row's once one's taken
  // out, or the one before after the last, or to adding once none are left
  const focusAt = useRowFocus(listRef, USED_UP, () => fieldRef.current)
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

  const changeItems = (change: PantryItemsChange) => {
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
    setLoaded(shown => {
      const before = shown.status === 'ready' ? shown.pantry.items : []
      const kept = afterAdd(items, takenOut.current, [...before, ...known])
      return { status: 'ready', pantry: { items: kept, scope } }
    })
  }

  // Why the last change failed goes once there's another
  const clearErrors = () => {
    setError(undefined)
    setAddError(undefined)
  }

  /**
   * Adds things, as the person named them, saying what was added and what
   * was there already, and that the rest are left to add when `leftOver`
   * says some were, under the add field or, when `pinned`, in sight with
   * the rest. Answers how it went, with why it couldn't be done for the
   * caller to say, as the receipt panel does over the page.
   */
  const save = async (
    names: string[],
    leftOver = false,
    pinned?: true,
  ): Promise<AddOutcome> => {
    setSaid(undefined)
    clearErrors()
    try {
      const result = await counted(addToPantry(names, today))
      show(result)
      const message = addedMessage(result.added, result.already)
      setSaid({
        message: leftOver
          ? `${message} ${leftToAdd(PANTRY_LIMITS.perAdd)}`
          : message,
        pinned,
      })
      return { ok: true }
    } catch (error_) {
      return { ok: false, message: errorMessage(error_, NOT_SAVED) }
    }
  }

  /** The same from the add field, saying under it why it couldn't be done. */
  const add: AddToPantry = async (names, leftOver) => {
    const outcome = await save(names, leftOver)
    if (!outcome.ok) setAddError(outcome.message)
    return outcome
  }

  /**
   * Have it, on something a recipe is missing: adds it as the list names
   * it, saying so in sight, as the add field may be out of view, and why
   * it couldn't be added, as for want of a connection or room.
   */
  const haveIt: HaveIt = async name => {
    const outcome = await save([name], false, true)
    if (!outcome.ok) setError(outcome.message)
  }

  /** Says something in sight, as what a recipe was planned for. */
  const say: Say = (message, link) => {
    clearErrors()
    setSaid({ message, pinned: true, link })
  }

  // What the last add said under the add field, and why it couldn't be
  // done, go, as once dictation starts there. What's pinned stays.
  const clearAddStatus = () => {
    setAddError(undefined)
    setSaid(current =>
      current?.removed || current?.pinned ? current : undefined,
    )
  }

  // Out at once, and back where it was if that can't be saved
  const takeOut = (item: PantryItem) => {
    clearErrors()
    takenOut.current.add(item.id)
    changeItems(outOfPantry([item.id]))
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
    change: PantryItemsChange,
    send: () => Promise<void>,
  ) => {
    const before = pantry?.items.filter(item => ids.includes(item.id)) ?? []
    clearErrors()
    changeItems(change)
    try {
      await counted(send())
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

  /**
   * Sets something's dates, shown once they're saved. Answers how it went,
   * with why it couldn't be done for the dates panel to say, as the panel
   * keeps the dates picked.
   */
  const setDates: SetDates = async (id, dates) => {
    clearErrors()
    try {
      await counted(saveDates(id, dates))
      changeItems(datesAs(id, dates))
      return { ok: true }
    } catch (error_) {
      return { ok: false, message: errorMessage(error_, NOT_SAVED) }
    }
  }

  const removed = said?.removed
  // What's said in sight, rather than under the add field
  const pinned = removed !== undefined || said?.pinned === true
  // Puts back what was last taken out, with its own days and whether it was
  // always here, once taking it out is saved, so the two can't arrive the
  // other way round. The meals that used it still do.
  const undo =
    removed &&
    (async () => {
      setUndoing(true)
      clearErrors()
      const { item } = removed
      try {
        if (await removed.saved) {
          const result = await counted(
            addToPantry([item.name], item.seenOn, item),
          )
          // On what it put back, or what the pantry had already in its place,
          // by name, as another thing can have its key
          const [back] = [...result.added, ...result.already]
          focusAt.current = result.items.findIndex(other => other.name === back)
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
    scope: pantry?.scope,
    // What meals used since anyone last said it was here
    checking: pantry ? toCheck(pantry.items) : [],
    sharedWith: pantry && sharedWith(pantry.scope, known),
    // What the last add did, said under the add field, and why it couldn't
    status: pinned ? '' : (said?.message ?? ''),
    addError,
    // What's said in sight: what was last taken out, with Undo, or what
    // Have it or Plan it did, with where to go next, and why a change to
    // what's there couldn't be made
    pinned: pinned ? said?.message : undefined,
    link: said?.link,
    error,
    undoing,
    refs: { field: fieldRef, list: listRef },
    add,
    clearAddStatus,
    save,
    haveIt,
    say,
    remove,
    takeOut,
    undo,
    stillHave,
    setAlways,
    setDates,
  }
}
