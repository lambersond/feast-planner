import { useState } from 'react'
import { atHomeRows } from './at-home'
import {
  isInHousehold,
  listHeading,
  listNotLoaded,
  listParts,
  partItems,
  plansChanged,
  plansToMake,
} from './both-lists'
import { FAILED } from './constants'
import {
  checkShoppingItem,
  makeShoppingList,
  removeShoppingItem,
} from './shopping-list-api'
import { useBuyIt } from './use-buy-it'
import { useListOutbox } from './use-list-outbox'
import { useLoadedLists } from './use-loaded-lists'
import { usePutAway } from './use-put-away'
import { useRemovalFocus } from './use-removal-focus'
import {
  checkedAs,
  listText,
  listView,
  putBack,
  withAdded,
  withItems,
  withMade,
  without,
} from './utils'
import { withWaiting } from './waiting'
import { useHouseholdState } from '@/hooks/household-state'
import { notePlanScope, usePlanToLoad } from '@/hooks/plan-scope'
import { useNow } from '@/hooks/use-now'
import { errorMessage } from '@/utils/error-message'
import { toDateKey } from '@/utils/meal-schedule'
import type { Grouping, ItemsChange, ListItem } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { ShoppingList } from '@/schemas/types'

/**
 * The household's shopping list and the person's own, as one, laid out as
 * `grouping` says, and the changes made to them, each to the list it's on,
 * which show straight away and go back when they can't be saved. Offline,
 * checks and removes are kept on the device to send once there's a
 * connection, showing as waiting. Out of a household, it's their own.
 * What the pantry has is left off what's to buy, at home, with Buy it to
 * put it back and Still have for what meals used, and what's ticked can be
 * put in the pantry after a shop.
 */
export function useShoppingList(grouping: Grouping) {
  const now = useNow()
  const today = toDateKey(now)
  // Loaded again when the person joins or leaves a household. The plan
  // chosen on this device is for other pages: this one shows both.
  const { householdChanges } = usePlanToLoad()
  const loadKey = String(householdChanges)
  const household = useHouseholdState()
  const [loaded, setLoaded, catchUp, countPantryChange] = useLoadedLists(
    today,
    loadKey,
  )
  const [making, setMaking] = useState(false)
  const [error, setError] = useState<string>()
  const [copied, setCopied] = useState(false)
  const { removing, ...refs } = useRemovalFocus()
  const outbox = useListOutbox()

  // The lists of before the person joined or left a household are no
  // longer theirs, so the page waits for the next
  const current = loaded.key === loadKey ? loaded : undefined
  const lists = current?.status === 'ready' ? current.lists : undefined
  const known =
    household.status === 'ready' ? household.state.household : undefined
  const inHousehold = lists ? isInHousehold(lists, known !== undefined) : false
  // With the changes waiting on the device to sync
  const shown = lists && withWaiting(lists, outbox.waiting)
  const parts = shown ? listParts(shown, inHousehold) : []
  const atHome = atHomeRows(shown?.pantry, partItems(parts), today)
  const view = listView(parts, grouping, now, atHome)
  const notLoaded =
    current?.status === 'error'
      ? current.message
      : lists && listNotLoaded(lists, inHousehold)
  const buyIt = useBuyIt({
    pantry: lists?.pantry,
    today,
    setLoaded,
    catchUp,
    countChange: countPantryChange,
    page: refs.page,
  })
  const putAway = usePutAway({
    parts,
    pantry: lists?.pantry,
    settled: lists !== undefined && lists.failed === undefined,
    today,
    catchUp,
    page: refs.page,
    doneToggle: refs.doneToggle,
  })

  const changeItems = (scope: PlanScopeName, change: ItemsChange) => {
    setLoaded(shown => withItems(shown, scope, change))
  }

  // What was said about the last change goes once there's another
  const clearMessages = () => {
    setError(undefined)
    setCopied(false)
  }

  const toggle = async (item: ListItem) => {
    const checked = !item.checked
    clearMessages()
    changeItems(item.scope, checkedAs(item.id, checked))
    try {
      await outbox.save(
        {
          kind: 'check',
          scope: item.scope,
          itemId: item.id,
          checked,
          from: today,
        },
        async () => {
          await checkShoppingItem(item.scope, item.id, checked, today)
          catchUp()
        },
      )
    } catch (error_) {
      changeItems(item.scope, checkedAs(item.id, item.checked))
      setError(errorMessage(error_, FAILED.check))
    }
  }

  // Off its list straight away, and back where it was if that fails
  const remove = async (item: ListItem, button: HTMLButtonElement) => {
    const items = lists?.[item.scope]?.list?.items ?? []
    const at = items.findIndex(other => other.id === item.id)
    const listed = items[at] ?? item
    clearMessages()
    removing(button)
    changeItems(item.scope, without(item.id))
    try {
      await outbox.save(
        { kind: 'remove', scope: item.scope, itemId: item.id, from: today },
        async () => {
          await removeShoppingItem(item.scope, item.id, today)
          catchUp()
        },
      )
    } catch (error_) {
      changeItems(item.scope, putBack(listed, at))
      setError(errorMessage(error_, FAILED.remove))
    }
  }

  // The list an add returns, which it made when there wasn't one, unless
  // the lists were loaded again by then
  const added = (scope: PlanScopeName, list: ShoppingList) => {
    clearMessages()
    setLoaded(shown => withAdded(shown, loadKey, scope, list))
    catchUp()
  }

  // Makes a plan's list again, showing it once it's made. It's the person's
  // own when the household's was asked for, as after they left it on
  // another device, which loads the lists again.
  const makeList = async (asked: PlanScopeName) => {
    const { list, scope } = await makeShoppingList(asked, today)
    notePlanScope(asked, scope)
    setLoaded(shown => withMade(shown, loadKey, scope, list))
    catchUp()
  }

  // Makes each plan's list again, at once
  const make = async () => {
    setMaking(true)
    clearMessages()
    const results = await Promise.allSettled(
      plansToMake(parts).map(scope => makeList(scope)),
    )
    const failed = results.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    )
    if (failed) setError(errorMessage(failed.reason, FAILED.make))
    setMaking(false)
  }

  // Copied the way it's shown, grouped or A to Z
  const copy = async () => {
    const text = listText(view)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setError('Your browser didn’t let Feast Planner copy the list.')
    }
  }

  return {
    today,
    loading: !current || current.status === 'loading',
    lists,
    notLoaded,
    // Without the pantry, the lists show everything
    pantryNotLoaded: lists?.pantryFailed && FAILED.pantry,
    inHousehold,
    heading: listHeading(parts, known, now),
    view,
    changedNote: plansChanged(parts),
    making,
    error,
    copied,
    refs,
    buyIt,
    putAway,
    toggle,
    remove,
    added,
    make,
    copy,
  }
}
