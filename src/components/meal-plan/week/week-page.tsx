'use client'

import { useEffect, useState } from 'react'
import { CalendarPlus, ChevronLeft, ChevronRight, History } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { WeekDayMeals } from './week-day-meals'
import { WeekDayStrip } from './week-day-strip'
import { WeekGrid } from './week-grid'
import { Alert, buttonStyles, LogoLoader } from '@/components/common'
import {
  notePlanScope,
  planOwner,
  PlanScopeLoading,
  PlanScopeSwitch,
  usePlanScope,
} from '@/components/plan-scope'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import {
  type UpcomingMeal,
  useMealsFromToday,
  usePlannedMealsScope,
  usePlannedMealsStatus,
} from '@/hooks/use-planned-meals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { dateKeySchema, type PlannedMeal } from '@/schemas/meal-plan-schema'
import { fetchPlannedMeals } from '@/utils/meal-plan-api'
import {
  addDays,
  compareMealTimes,
  daysFrom,
  isMealOver,
  type MealTime,
  shortDate,
  toDateKey,
  weekStart,
} from '@/utils/meal-schedule'
import type { WeekViewProps } from './types'

const isLoading = (status: string) => status === 'idle' || status === 'loading'

// What was planned for the days of the week before today, once loaded
type Past = { key: string; meals?: PlannedMeal[]; failed?: boolean }

const mealCount = (count: number) =>
  `${count} ${count === 1 ? 'meal' : 'meals'}`

// Such as "4 meals, 2 cooked". A main and a side for one dinner are one meal.
function weekSummary(meals: PlannedMeal[]) {
  const times = new Map<string, boolean>()
  for (const meal of meals) {
    const key = `${meal.date} ${meal.slot}`
    times.set(key, (times.get(key) ?? false) || Boolean(meal.cookedOn))
  }
  if (times.size === 0) return 'Nothing planned'
  const cooked = [...times.values()].filter(Boolean).length
  return cooked > 0
    ? `${mealCount(times.size)}, ${cooked} cooked`
    : mealCount(times.size)
}

const navLink = buttonStyles({ variant: 'secondary' })
const arrow =
  'grid size-11 place-items-center rounded-xl text-text-primary transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-primary'

// The grid needs the width of a laptop; tablets get the days as a list, and
// phones a row of day buttons
const GRID = '(min-width: 64rem)'
const LIST = '(min-width: 48rem)'

function Week({ start: asked }: Readonly<{ start?: string }>) {
  const now = useNow()
  const today = toDateKey(now)
  const recipes = useRecipes()
  const recipesStatus = useRecipesStatus()
  const planStatus = usePlannedMealsStatus()
  const planShown = usePlannedMealsScope()
  const fromToday = useMealsFromToday()
  const plan = usePlanScope()
  const { openModal } = useModals()
  const [past, setPast] = useState<Past>()
  const grid = useMediaQuery(GRID)
  const list = useMediaQuery(LIST)

  const start = weekStart(
    dateKeySchema.safeParse(asked).success && asked ? asked : today,
  )
  const days = daysFrom(start, 7)
  const end = days[6]
  const thisWeek = start === weekStart(today)
  // Days before today come from the server, from the plan chosen, and
  // again when the person joins or leaves a household; the rest are on the
  // plan loaded already
  const pastTo = end < today ? end : addDays(today, -1)
  const pastKey =
    start < today
      ? `${start} ${pastTo} ${plan.scope} ${plan.householdChanges}`
      : undefined
  const { scope } = plan

  useEffect(() => {
    if (!pastKey) return
    let cancelled = false
    const [from, to] = pastKey.split(' ')
    fetchPlannedMeals(scope, from, to).then(
      ({ meals, scope: used }) => {
        if (cancelled) return
        notePlanScope(scope, used)
        setPast({ key: pastKey, meals })
      },
      () => {
        if (!cancelled) setPast({ key: pastKey, failed: true })
      },
    )
    return () => {
      cancelled = true
    }
  }, [pastKey, scope])

  // Another plan, just chosen, loads under the switch
  const switching = isLoading(planStatus) && planShown !== undefined
  if (isLoading(recipesStatus) || (isLoading(planStatus) && !switching)) {
    return <LogoLoader />
  }

  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]))
  const pastMeals = past?.key === pastKey ? past?.meals : undefined
  const pastLoading = pastKey !== undefined && past?.key !== pastKey
  const pastFailed =
    pastKey !== undefined && past?.key === pastKey && past.failed
  const shown: UpcomingMeal[] = [
    ...(pastMeals ?? []).flatMap(meal => {
      const recipe = byId.get(meal.recipeId)
      return recipe ? [{ ...meal, recipe }] : []
    }),
    ...fromToday.filter(
      meal => meal.date >= today && meal.date >= start && meal.date <= end,
    ),
  ]

  const addDish = ({ date, slot }: MealTime) => {
    openModal('AddDishModal', { date, slot })
  }

  // The next meal on the plan, which is this week's only if it's in it
  const next = fromToday
    .filter(meal => !meal.cookedOn && !isMealOver(meal, now))
    .toSorted(compareMealTimes)
    .at(0)

  const view: WeekViewProps = {
    days,
    mealsOn: date =>
      date < today && pastLoading
        ? undefined
        : shown.filter(meal => meal.date === date),
    today,
    now,
    next,
    onAddDish: addDish,
  }

  return (
    <div className='flex w-full flex-col gap-8 pt-8'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        <div className='flex min-w-0 flex-col gap-1'>
          <h1 className='font-display text-3xl'>
            {thisWeek ? 'This week' : `Week of ${shortDate(start)}`}
          </h1>
          {plan.household && (
            <p className='text-sm text-text-secondary wrap-anywhere'>
              {planOwner(plan.scope, plan.household)}
            </p>
          )}
          <div className='flex flex-wrap items-center gap-x-5 gap-y-1'>
            <nav aria-label='Weeks' className='-ml-3 flex items-center gap-1'>
              <Link
                href={`/week?start=${addDays(start, -7)}`}
                aria-label='Last week'
                className={arrow}
              >
                <ChevronLeft aria-hidden className='size-5' />
              </Link>
              <span className='px-1 font-semibold'>
                {`${shortDate(start)} to ${shortDate(end)}`}
              </span>
              <Link
                href={`/week?start=${addDays(start, 7)}`}
                aria-label='Next week'
                className={arrow}
              >
                <ChevronRight aria-hidden className='size-5' />
              </Link>
              {!thisWeek && (
                <Link
                  href='/week'
                  className={buttonStyles({ variant: 'ghost', size: 'sm' })}
                >
                  This week
                </Link>
              )}
            </nav>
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
      {pastFailed && (
        <Alert tone='error'>
          The days before today couldn’t be loaded. Refresh the page to try
          again.
        </Alert>
      )}

      {switching && <PlanScopeLoading scope={plan.scope} />}
      {!switching && grid && <WeekGrid {...view} />}
      {!switching && !grid && list && (
        <ol className='grid grid-cols-2 gap-x-6 gap-y-8'>
          {days.map(date => (
            <li key={date}>
              <WeekDayMeals
                date={date}
                meals={view.mealsOn(date)}
                now={now}
                next={next}
                onAddDish={addDish}
              />
            </li>
          ))}
        </ol>
      )}
      {/* A new week opens on its own day */}
      {!switching && !list && <WeekDayStrip key={start} {...view} />}
    </div>
  )
}

/**
 * A week of the plan, Sunday to Saturday: what's planned for each meal, and
 * what was cooked. `start` is a day in the week to show; this week without.
 */
export function WeekPage({ start }: Readonly<{ start?: string }>) {
  const { status } = useSession()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <Week start={start} />
}
