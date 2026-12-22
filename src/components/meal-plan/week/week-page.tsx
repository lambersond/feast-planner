'use client'

import { CalendarPlus, History } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { usePastMeals } from '../hooks/use-past-meals'
import { UndoAlert } from '../undo-alert'
import { isLoading } from '../utils/status'
import { DishMenuHint, useDishMenuOpened } from './dish-menu'
import { useWeekActions } from './use-week-actions'
import { getsDishMenu, nextMeal, weekMeals, weekOf, weekSummary } from './utils'
import { WeekNav } from './week-nav'
import { WeekView } from './week-view'
import { Alert, buttonStyles, LogoLoader } from '@/components/common'
import {
  planOwner,
  PlanScopeLoading,
  PlanScopeSwitch,
} from '@/components/plan-scope'
import { usePlanFromAddress, usePlanScope } from '@/hooks/plan-scope'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import {
  useMealsFromToday,
  usePlannedMealsScope,
  usePlannedMealsStatus,
} from '@/hooks/use-planned-meals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { useSessionStatus } from '@/hooks/use-session-status'
import { shortDate, toDateKey } from '@/utils/meal-schedule'
import type { DishAction, WeekPageProps, WeekViewProps } from './types'
import type { MealTime } from '@/utils/types'

const navLink = buttonStyles({ variant: 'secondary' })

function Week({ start: asked }: Readonly<WeekPageProps>) {
  const now = useNow()
  const today = toDateKey(now)
  const recipes = useRecipes()
  const recipesStatus = useRecipesStatus()
  const planStatus = usePlannedMealsStatus()
  const planShown = usePlannedMealsScope()
  const fromToday = useMealsFromToday()
  usePlanFromAddress()
  const plan = usePlanScope()
  const { openModal } = useModals()
  const week = weekOf(asked, today)
  const { start, days, end } = week
  // Days before today come from the server, from the plan chosen, and
  // again when the person joins or leaves a household; the rest are on the
  // plan loaded already
  const past = usePastMeals(week.past)
  const actions = useWeekActions(now, start, past)
  const { refs, done, undoing, actionError } = actions
  const menuOpened = useDishMenuOpened()

  // Another plan, just chosen, loads under the switch
  const switching = isLoading(planStatus) && planShown !== undefined
  if (isLoading(recipesStatus) || (isLoading(planStatus) && !switching)) {
    return <LogoLoader />
  }

  const pastLoading = past.status === 'loading'
  const shown = weekMeals(past.meals, fromToday, recipes, week, today)

  // Until someone's opened a dish's menu, the week says how
  const showHint = !menuOpened && shown.some(dish => getsDishMenu(dish))

  const addDish = ({ date, slot }: MealTime) => {
    openModal('AddDishModal', { date, slot })
  }

  const moveDish: DishAction = (dish, meal) => {
    openModal('MoveDishModal', {
      dish,
      onMove: to => actions.moveDish(dish, to),
      onMoved: to => actions.movedDish(dish, meal, to),
    })
  }

  const view: WeekViewProps = {
    days,
    mealsOn: date =>
      date < today && pastLoading
        ? undefined
        : shown.filter(meal => meal.date === date),
    today,
    now,
    next: nextMeal(fromToday, now),
    cooking: actions.cooking,
    removing: actions.removing,
    making: actions.making,
    onAddDish: addDish,
    onCook: actions.cook,
    onRemove: actions.remove,
    onMoveDish: moveDish,
    onRemoveDish: actions.removeDish,
    onMakeMain: actions.makeMainDish,
    planOf: actions.planOf,
  }

  return (
    <div ref={refs.page} className='flex w-full flex-col gap-8 pt-8'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        <div className='flex min-w-0 flex-col gap-1'>
          <h1
            ref={refs.heading}
            tabIndex={-1}
            className='font-display text-3xl outline-none'
          >
            {week.thisWeek ? 'This week' : `Week of ${shortDate(start)}`}
          </h1>
          {plan.household && (
            <p className='text-sm text-text-secondary wrap-anywhere'>
              {planOwner(plan.scope, plan.household)}
            </p>
          )}
          <div className='flex flex-wrap items-center gap-x-5 gap-y-1'>
            <WeekNav start={start} end={end} thisWeek={week.thisWeek} />
            {!pastLoading && !switching && (
              <p className='text-text-secondary'>{weekSummary(shown)}</p>
            )}
          </div>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <Link href='/cooked' className={navLink}>
            <History aria-hidden className='size-4' />
            Cooked meals
          </Link>
          {end >= today && (
            <Link href='/plan' className={navLink}>
              <CalendarPlus aria-hidden className='size-4' />
              Plan meals
            </Link>
          )}
        </div>
      </header>

      {plan.household && (
        <PlanScopeSwitch
          scope={plan.scope}
          household={plan.household}
          onChange={plan.setScope}
        />
      )}

      {recipesStatus === 'error' && (
        <Alert tone='error'>
          Your recipes couldn’t be loaded. Refresh the page to try again.
        </Alert>
      )}
      {planStatus === 'error' && (
        <Alert tone='error'>
          Your meal plan couldn’t be loaded. Refresh the page to try again.
        </Alert>
      )}
      {past.status === 'error' && (
        <Alert tone='error'>
          The days before today couldn’t be loaded. Refresh the page to try
          again.
        </Alert>
      )}
      {actionError && <Alert tone='error'>{actionError}</Alert>}
      {done && (
        <UndoAlert
          done={done}
          undoing={undoing}
          undoRef={refs.undoButton}
          onUndo={actions.undo}
          onClear={actions.clearDone}
        />
      )}

      {switching && <PlanScopeLoading scope={plan.scope} />}
      {!switching && (
        <div className='flex flex-col gap-3'>
          {showHint && <DishMenuHint />}
          <WeekView {...view} />
        </div>
      )}
      {/* Always there, so what's said in it is announced */}
      <p role='status' className='sr-only'>
        {actions.mainStatus}
      </p>
    </div>
  )
}

/**
 * A week of the plan, Sunday to Saturday: what's planned for each meal, and
 * what was cooked. `start` is a day in the week to show; this week without.
 */
export function WeekPage({ start }: Readonly<WeekPageProps>) {
  const status = useSessionStatus()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <Week start={start} />
}
