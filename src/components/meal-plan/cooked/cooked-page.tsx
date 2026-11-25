'use client'

import { useState } from 'react'
import { History } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isLoading } from '../utils/status'
import { CookedDay } from './cooked-day'
import { useCookedMeals } from './use-cooked-meals'
import {
  byCookedDay,
  cookedDishes,
  cookedSummary,
  mostCookedLabel,
} from './utils'
import { Alert, Button, buttonStyles, LogoLoader } from '@/components/common'
import {
  planOwner,
  PlanScopeLoading,
  PlanScopeSwitch,
} from '@/components/plan-scope'
import { usePlanFromAddress, usePlanScope } from '@/hooks/plan-scope'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { useSessionStatus } from '@/hooks/use-session-status'
import { mealPhrase, toDateKey } from '@/utils/meal-schedule'
import type { PlanAgain } from './types'
import type { MealTime } from '@/utils/types'

function CookedMeals() {
  const now = useNow()
  const today = toDateKey(now)
  const recipes = useRecipes()
  const recipesStatus = useRecipesStatus()
  const { openModal } = useModals()
  usePlanFromAddress()
  const plan = usePlanScope()
  const { loaded, switching, loadingEarlier, error, showEarlier } =
    useCookedMeals(plan, today)
  const [planned, setPlanned] = useState<MealTime>()

  if ((loaded.status === 'loading' && !switching) || isLoading(recipesStatus)) {
    return <LogoLoader />
  }

  const dishes =
    loaded.status === 'ready' ? cookedDishes(loaded.meals, recipes) : []
  const days = byCookedDay(dishes)
  const favorites = mostCookedLabel(dishes)
  const summary =
    loaded.status === 'ready' && dishes.length > 0
      ? cookedSummary(dishes, loaded.since)
      : undefined

  const planAgain: PlanAgain = recipe => {
    setPlanned(undefined)
    openModal('AddToPlanModal', {
      recipe: { id: recipe.id, title: recipe.title, tags: recipe.tags },
      onAdded: setPlanned,
    })
  }

  return (
    <div className='flex w-full max-w-2xl flex-col gap-6 pt-8'>
      <header>
        <h1 className='font-display text-3xl'>Cooked meals</h1>
        {plan.household && (
          <p className='mt-1 text-sm text-text-secondary wrap-anywhere'>
            {planOwner(plan.scope, plan.household)}
          </p>
        )}
        {!switching && summary && (
          <p className='mt-1 text-sm text-text-secondary'>{summary}</p>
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
          {loaded.status === 'error' && (
            <Alert tone='error'>
              Your cooked meals couldn’t be loaded. Refresh the page to try
              again.
            </Alert>
          )}
          {error && <Alert tone='error'>{error}</Alert>}
          {planned && (
            <Alert
              tone='success'
              action={
                <Link
                  href='/'
                  className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                >
                  See your meal plan
                </Link>
              }
            >
              {`Added to ${mealPhrase(planned, now)}.`}
            </Alert>
          )}

          {favorites && (
            <p className='text-sm text-text-secondary'>
              <span className='font-medium text-text-primary'>
                Most cooked:{' '}
              </span>
              {favorites}
            </p>
          )}

          {loaded.status === 'ready' && dishes.length === 0 && (
            <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-dark px-6 py-16 text-center'>
              <History className='size-12 text-text-tertiary' />
              <div>
                <h2 className='text-xl font-semibold'>Nothing cooked lately</h2>
                <p className='mt-1 max-w-sm text-text-secondary'>
                  Mark meals cooked on your meal plan, and they show up here.
                </p>
              </div>
              <Link href='/' className={buttonStyles({})}>
                Go to the meal plan
              </Link>
            </div>
          )}

          {days.length > 0 && (
            <ol className='flex flex-col gap-5'>
              {days.map(day => (
                <CookedDay
                  key={day.date}
                  date={day.date}
                  dishes={day.dishes}
                  now={now}
                  onPlan={planAgain}
                />
              ))}
            </ol>
          )}

          {loaded.status === 'ready' && loaded.earlier && (
            <Button
              variant='secondary'
              loading={loadingEarlier}
              onClick={showEarlier}
              className='self-center'
            >
              Show earlier meals
            </Button>
          )}
        </>
      )}
    </div>
  )
}

/** The meals the user has cooked, the latest first. */
export function CookedPage() {
  const status = useSessionStatus()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <CookedMeals />
}
