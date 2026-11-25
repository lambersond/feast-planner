import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMakeMain } from '../hooks/use-make-main'
import { chosenOf, withDish } from './utils'
import { useMealPlanApis } from '@/hooks/use-planned-meals'
import { backTo, dishIn } from '@/utils/meal-page'
import { withMainDish } from '@/utils/planned-meals'
import type { MealPageProps } from './types'

/**
 * A meal's page: its dishes, the one shown, and where it goes back to.
 * Choosing a dish shows it from what's on the page already, says so in the
 * address without adding to the history, and, when the page was scrolled
 * past the tabs, shows it from its top, just under them. Making the one
 * shown the main dish shows it first at once, here and on the plan the app
 * has loaded, focusing its tab, then loads the page again from the server.
 * `panelRef` goes on what shows the dish, and `pinnedRef` on the tabs.
 */
export function useMealPage({
  time,
  meal,
  dishId,
  from: fromServer,
}: MealPageProps) {
  const router = useRouter()
  const { showMainDish, makeMain } = useMealPlanApis()
  // The server's dishes, shown with a main dish made until it answers again
  const [given, setGiven] = useState(meal.dishes)
  const [dishes, setDishes] = useState(meal.dishes)
  if (meal.dishes !== given) {
    setGiven(meal.dishes)
    setDishes(meal.dishes)
  }
  const [chosenId, setChosenId] = useState(chosenOf(meal.dishes, dishId).id)
  const [from, setFrom] = useState(fromServer)
  const [error, setError] = useState<string>()
  const tabs = useRef(new Map<number, HTMLButtonElement>())
  const panelRef = useRef<HTMLDivElement>(null)
  const pinnedRef = useRef<HTMLDivElement>(null)
  const scrollToDish = useRef(false)
  const chosen = chosenOf(dishes, chosenId)

  // A copy of the page saved for offline is the same whichever dish it's
  // opened on, from wherever, so the address says: its main dish when it
  // names none of the meal's
  const opened = useRef(meal.dishes)
  useEffect(() => {
    const query = new URLSearchParams(globalThis.location.search)
    setChosenId(chosenOf(opened.current, dishIn(query.get('dish'))).id)
    setFrom(backTo(query.get('from')))
  }, [])

  useLayoutEffect(() => {
    if (!scrollToDish.current) return
    scrollToDish.current = false
    const top = panelRef.current?.getBoundingClientRect().top
    const under = pinnedRef.current?.getBoundingClientRect().bottom
    if (top !== undefined && under !== undefined && top < under) {
      globalThis.scrollBy({ top: top - under })
    }
  }, [chosenId])

  /** Shows the dish `id`, focusing its tab when `focus`, as arrow keys do. */
  const choose = (id: number, focus = false) => {
    if (focus) tabs.current.get(id)?.focus({ preventScroll: true })
    if (id === chosen.id) return
    setChosenId(id)
    setError(undefined)
    scrollToDish.current = true
    // Without a new entry in the history, so Back leaves the page. Next
    // keeps its own state with what's given
    globalThis.history.replaceState(
      {},
      '',
      withDish(globalThis.location.href, id),
    )
  }

  const mainDish = useMakeMain({
    show: (choice, id) => {
      setDishes(current => withMainDish(current, choice, id))
      showMainDish(choice, id, meal.scope)
    },
    save: async choice => {
      await makeMain(choice.id, meal.scope)
      router.refresh()
    },
    find: id => tabs.current.get(id),
    setError,
  })

  return {
    /** The meal's dishes, its main dish first. */
    dishes,
    /** The dish shown. */
    chosen,
    /** The page it goes back to. */
    from,
    /** Why the dish shown couldn't be made the main dish. */
    error,
    /** What's said once it's made the main dish, for a polite status. */
    status: mainDish.status,
    /** Whether one of its dishes is being made the main dish. */
    making: mainDish.making.size > 0,
    choose,
    /** Makes the dish shown the meal's main dish. */
    makeMain: () => {
      const choice = { ...time, id: chosen.id, title: chosen.title }
      void mainDish.makeMain(choice, dishes)
    },
    /** Notes a dish's tab, for focus to move to. */
    tabRef: (id: number, tab: HTMLButtonElement | null) => {
      if (tab) tabs.current.set(id, tab)
      else tabs.current.delete(id)
    },
    panelRef,
    pinnedRef,
  }
}
