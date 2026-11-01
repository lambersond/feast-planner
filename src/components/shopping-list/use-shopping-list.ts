import { useState } from 'react'
import { FAILED } from './constants'
import { addedTitle } from './groups'
import {
  checkShoppingItem,
  makeShoppingList,
  removeShoppingItem,
} from './shopping-list-api'
import { useLoadedList } from './use-loaded-list'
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
import { usePlanScope } from '@/hooks/plan-scope'
import { useNow } from '@/hooks/use-now'
import { errorMessage } from '@/utils/error-message'
import { toDateKey } from '@/utils/meal-schedule'
import type { Grouping, ItemsChange } from './types'
import type { ShoppingList, ShoppingListItem } from '@/schemas/types'

/**
 * The shopping list of the plan chosen, laid out as `grouping` says, and
 * the changes made to it, which show straight away and go back when they
 * can't be saved.
 */
export function useShoppingList(grouping: Grouping) {
  const now = useNow()
  const today = toDateKey(now)
  const plan = usePlanScope()
  // The plan chosen, loaded again when the person joins or leaves a household
  const loadKey = `${plan.scope} ${plan.householdChanges}`
  const { scope } = plan
  const [loaded, setLoaded] = useLoadedList(scope, today, loadKey)
  const [making, setMaking] = useState(false)
  const [error, setError] = useState<string>()
  const [copied, setCopied] = useState(false)
  const { removing, ...refs } = useRemovalFocus()

  // Another plan's list, just chosen, loads under the switch
  const switching = loaded.key !== loadKey && loaded.status !== 'loading'
  const shownKey = loaded.key
  const state =
    loaded.status === 'ready' && !switching ? loaded.state : undefined
  const list = state?.list
  // Changes go to the plan whose list shows
  const listScope = state?.scope ?? scope
  // On the household's list, what members added themselves is nobody's
  const addedBy = addedTitle(listScope)
  const view = listView(list, grouping, now, addedBy)

  const changeItems = (change: ItemsChange) => {
    setLoaded(current => withItems(current, change))
  }

  // What was said about the last change goes once there's another
  const clearMessages = () => {
    setError(undefined)
    setCopied(false)
  }

  const toggle = async (item: ShoppingListItem) => {
    const checked = !item.checked
    clearMessages()
    changeItems(checkedAs(item.id, checked))
    try {
      await checkShoppingItem(listScope, item.id, checked, today)
    } catch (error_) {
      changeItems(checkedAs(item.id, item.checked))
      setError(errorMessage(error_, FAILED.check))
    }
  }

  // Off the list straight away, and back where it was if that fails
  const remove = async (item: ShoppingListItem, button: HTMLButtonElement) => {
    const at = list?.items.findIndex(other => other.id === item.id) ?? -1
    clearMessages()
    removing(button)
    changeItems(without(item.id))
    try {
      await removeShoppingItem(listScope, item.id)
    } catch (error_) {
      changeItems(putBack(item, at))
      setError(errorMessage(error_, FAILED.remove))
    }
  }

  // The list an add returns, which it made when there wasn't one, unless
  // another plan's list shows by then
  const added = (addedTo: ShoppingList) => {
    clearMessages()
    setLoaded(current => withAdded(current, shownKey, addedTo))
  }

  const make = async () => {
    setMaking(true)
    clearMessages()
    try {
      const made = await makeShoppingList(listScope, today)
      setLoaded(current => withMade(current, shownKey, made, listScope))
    } catch (error_) {
      setError(errorMessage(error_, FAILED.make))
    }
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
    now,
    today,
    plan,
    loaded,
    switching,
    state,
    listScope,
    addedBy,
    view,
    making,
    error,
    copied,
    refs,
    toggle,
    remove,
    added,
    make,
    copy,
  }
}
