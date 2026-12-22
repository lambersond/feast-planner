import { CalendarPlus, ShoppingCart } from 'lucide-react'
import Link from 'next/link'
import { useMealsToMark } from '../hooks/use-past-meals'
import { UndoAlert } from '../undo-alert'
import { isLoading } from '../utils/status'
import { ComingUp } from './coming-up'
import { MealsToMark } from './meals-to-mark'
import { NextMealCards } from './next-meal-cards'
import { NothingPlanned } from './nothing-planned'
import { useUpcomingActions } from './use-upcoming-actions'
import { upcomingAgenda } from './utils'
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
  usePlannedMealsScope,
  usePlannedMealsStatus,
  useUpcomingMeals,
} from '@/hooks/use-planned-meals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { toDateKey } from '@/utils/meal-schedule'
import type { AddDish } from '../types'

/**
 * The signed-in home page: what's coming up on the meal plan, with the next
 * meal first and in focus.
 */
export function UpcomingMeals() {
  const recipes = useRecipes()
  const recipesStatus = useRecipesStatus()
  const planStatus = usePlannedMealsStatus()
  const planShown = usePlannedMealsScope()
  usePlanFromAddress()
  const plan = usePlanScope()
  const upcoming = useUpcomingMeals()
  const { openModal } = useModals()
  const now = useNow()
  const toMark = useMealsToMark(toDateKey(now))
  const {
    refs,
    removing,
    cooking,
    marking,
    done,
    undoing,
    actionError,
    remove,
    cook,
    markCooked,
    markSkipped,
    undoCook,
    clearDone,
  } = useUpcomingActions(now, toMark)

  // Another plan, just chosen, loads under the switch
  const switching = isLoading(planStatus) && planShown !== undefined
  if (isLoading(recipesStatus) || (isLoading(planStatus) && !switching)) {
    return <LogoLoader />
  }

  const { meals, days, comingUp, next, onlyEarlier, summary } = upcomingAgenda(
    upcoming,
    now,
  )

  const addDish: AddDish = ({ date, slot }) => {
    openModal('AddDishModal', { date, slot })
  }

  return (
    <div ref={refs.page} className='flex w-full flex-col gap-8 pt-8'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        {/* Narrows to the page, so a long household name wraps */}
        <div className='min-w-0'>
          <h1
            ref={refs.heading}
            tabIndex={-1}
            className='font-display text-3xl outline-none'
          >
            Meal plan
          </h1>
          {plan.household && (
            <p className='mt-1 text-sm text-text-secondary wrap-anywhere'>
              {planOwner(plan.scope, plan.household)}
            </p>
          )}
          {!switching && summary && (
            <p className='mt-1 text-sm text-text-secondary'>{summary}</p>
          )}
        </div>
        {/* Everything planned from today on, so today's meals count too */}
        {!switching && meals.length > 0 && (
          <Link
            href='/shopping-list'
            className={buttonStyles({ variant: 'secondary' })}
          >
            <ShoppingCart className='size-4' />
            Shopping list
          </Link>
        )}
      </header>

      {plan.household && (
        <PlanScopeSwitch
          scope={plan.scope}
          household={plan.household}
          onChange={plan.setScope}
        />
      )}
      {switching && <PlanScopeLoading scope={plan.scope} />}

      {!switching && (
        <>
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
          {actionError && <Alert tone='error'>{actionError}</Alert>}
          {done && (
            <UndoAlert
              done={done}
              undoing={undoing}
              undoRef={refs.undoButton}
              onUndo={done.cooked ? undoCook : undefined}
              onClear={clearDone}
            />
          )}
          {/* Only once loaded, so an empty card never flashes up */}
          {toMark.status === 'ready' && toMark.groups.length > 0 && (
            <MealsToMark
              groups={toMark.groups}
              scope={toMark.scope}
              now={now}
              marking={marking}
              onCooked={markCooked}
              onSkipped={markSkipped}
            />
          )}

          {recipesStatus === 'ready' &&
            planStatus === 'ready' &&
            meals.length === 0 && (
              <NothingPlanned hasRecipes={recipes.length > 0} />
            )}

          {/* Back on the plan's next meal when another plan's chosen */}
          {next && (
            <NextMealCards
              key={planShown}
              comingUp={comingUp}
              next={next}
              scope={planShown}
              now={now}
              cooking={cooking}
              onCook={cook}
              onAddDish={addDish}
            />
          )}

          {onlyEarlier && (
            <div className='flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-border-dark px-5 py-4'>
              <p className='text-text-secondary'>
                That’s everything planned for now.
              </p>
              <Link href='/plan' className={buttonStyles()}>
                <CalendarPlus aria-hidden className='size-4' />
                Plan meals
              </Link>
            </div>
          )}

          {days.length > 0 && (
            <ComingUp
              days={days}
              scope={planShown}
              now={now}
              next={next}
              onlyEarlier={onlyEarlier}
              listRef={refs.agenda}
              removing={removing}
              cooking={cooking}
              onRemove={remove}
              onCook={cook}
              onAddDish={addDish}
            />
          )}
        </>
      )}
    </div>
  )
}
