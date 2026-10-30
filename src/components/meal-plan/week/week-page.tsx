'use client'

import { useEffect, useRef, useState } from 'react'
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  History,
  Undo2,
} from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { WeekDayMeals } from './week-day-meals'
import { WeekDayStrip } from './week-day-strip'
import { WeekGrid } from './week-grid'
import { Alert, Button, buttonStyles, LogoLoader } from '@/components/common'
import {
  buttonsIn,
  MORE_BUTTONS,
} from '@/components/meal-plan/upcoming-meals/meal-actions-menu'
import {
  type CookMeal,
  mealKey,
  type RemoveMeal,
} from '@/components/meal-plan/upcoming-meals/types'
import {
  planOwner,
  PlanScopeLoading,
  PlanScopeSwitch,
  usePlanScope,
} from '@/components/plan-scope'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import { usePastMeals } from '@/hooks/use-past-meals'
import {
  type UpcomingMeal,
  useMealPlanApis,
  useMealsFromToday,
  usePlannedMealsScope,
  usePlannedMealsStatus,
} from '@/hooks/use-planned-meals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { dateKeySchema, type PlannedMeal } from '@/schemas/meal-plan-schema'
import {
  addDays,
  compareMealTimes,
  daysFrom,
  isMealOver,
  mealName,
  type MealTime,
  shortDate,
  toDateKey,
  weekStart,
} from '@/utils/meal-schedule'
import type { MealActions, WeekViewProps } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'

const isLoading = (status: string) => status === 'idle' || status === 'loading'

const messageOf = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

// The meal last marked cooked, in the week it's in, which can still be put
// back on the plan it was on
type Cooked = {
  ids: number[]
  key: string
  message: string
  week: string
  /** Whether it was before today, so not on the plan loaded from today on. */
  past: boolean
  scope?: PlanScopeName
}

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
  const { removeMeal, setCooked } = useMealPlanApis()
  const [cooking, setCooking] = useState<ReadonlySet<string>>(new Set())
  const [removing, setRemoving] = useState<ReadonlySet<number>>(new Set())
  const [cooked, setCookedMeal] = useState<Cooked>()
  const [undoing, setUndoing] = useState(false)
  const [actionError, setActionError] = useState<string>()
  const grid = useMediaQuery(GRID)
  const list = useMediaQuery(LIST)
  const page = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  // The meal a recipe came off, and where its More button was in the week
  const removedFrom = useRef<{ key: string; index: number }>(undefined)
  // Where focus goes once a meal is marked cooked, or put back on the plan:
  // Undo, or the meal's More button
  const focusAfterCook = useRef<'undo' | { key: string }>(undefined)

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
  const past = usePastMeals(
    start < today ? { from: start, to: pastTo } : undefined,
  )

  // After a recipe comes off the plan, focus moves to its meal's More button
  // while the meal has another not cooked, then to the next meal's, or to
  // the page heading when none are left
  useEffect(() => {
    const from = removedFrom.current
    if (from === undefined) return
    removedFrom.current = undefined
    const buttons = buttonsIn(page.current, MORE_BUTTONS)
    const next =
      buttons.find(button => button.dataset.meal === from.key) ??
      buttons[Math.min(from.index, buttons.length - 1)]
    ;(next ?? heading.current)?.focus()
  })

  // A meal marked cooked has no More menu, so focus moves to Undo. Put
  // back, it returns to the meal's More button.
  useEffect(() => {
    const target = focusAfterCook.current
    if (target === undefined) return
    focusAfterCook.current = undefined
    const button =
      target === 'undo'
        ? undoButton.current
        : buttonsIn(page.current, MORE_BUTTONS).find(
            more => more.dataset.meal === target.key,
          )
    ;(button ?? heading.current)?.focus()
  })

  // Another plan, just chosen, loads under the switch
  const switching = isLoading(planStatus) && planShown !== undefined
  if (isLoading(recipesStatus) || (isLoading(planStatus) && !switching)) {
    return <LogoLoader />
  }

  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]))
  const pastLoading = past.status === 'loading'
  const pastFailed = past.status === 'error'
  const shown: UpcomingMeal[] = [
    ...past.meals.flatMap(meal => {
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

  // Meals before today aren't on the plan loaded from today on, so they
  // change where they were loaded; today's change on the plan, so every
  // page shows them as they are
  const isPast = (time: MealTime) => time.date < today

  const remove: RemoveMeal = async meal => {
    const key = mealKey(meal)
    const index = buttonsIn(page.current, MORE_BUTTONS).findIndex(
      button => button.dataset.meal === key,
    )
    setActionError(undefined)
    setRemoving(current => new Set(current).add(meal.id))
    try {
      await (isPast(meal) ? past.removeMeals([meal.id]) : removeMeal(meal.id))
      removedFrom.current = { key, index }
    } catch (error) {
      setActionError(
        messageOf(error, 'That meal couldn’t be removed. Try again.'),
      )
    }
    setRemoving(current => {
      const rest = new Set(current)
      rest.delete(meal.id)
      return rest
    })
  }

  // Every dish of the meal not cooked yet is cooked together, on the day it
  // was planned when that's passed
  const cook: CookMeal = async group => {
    const key = mealKey(group)
    const ids = group.meals.map(meal => meal.id)
    const before = isPast(group)
    setActionError(undefined)
    setCooking(current => new Set(current).add(key))
    try {
      await (before ? past.setCooked(ids, true) : setCooked(ids, true))
      setCookedMeal({
        ids,
        key,
        message: `Marked ${mealName(group, now)} cooked.`,
        week: start,
        past: before,
        scope: before ? past.scope : planShown,
      })
      focusAfterCook.current = 'undo'
    } catch (error) {
      setActionError(
        messageOf(error, 'That meal couldn’t be marked cooked. Try again.'),
      )
    }
    setCooking(current => {
      const rest = new Set(current)
      rest.delete(key)
      return rest
    })
  }

  const undoCook = async () => {
    if (!cooked) return
    setActionError(undefined)
    setUndoing(true)
    try {
      await (cooked.past
        ? past.setCooked(cooked.ids, false)
        : setCooked(cooked.ids, false))
      setCookedMeal(undefined)
      focusAfterCook.current = { key: cooked.key }
    } catch (error) {
      setActionError(
        messageOf(
          error,
          'That meal couldn’t be put back on the plan. Try again.',
        ),
      )
    }
    setUndoing(false)
  }

  // Only in its week, while its plan shows, as that's the plan it goes back on
  const undoable =
    cooked?.week === start &&
    cooked.scope === (cooked.past ? past.scope : planShown)

  // The next meal on the plan, which is this week's only if it's in it
  const next = fromToday
    .filter(meal => !meal.cookedOn && !isMealOver(meal, now))
    .toSorted(compareMealTimes)
    .at(0)

  const actions: MealActions = {
    now,
    next,
    cooking,
    removing,
    onAddDish: addDish,
    onCook: cook,
    onRemove: remove,
  }
  const view: WeekViewProps = {
    ...actions,
    days,
    mealsOn: date =>
      date < today && pastLoading
        ? undefined
        : shown.filter(meal => meal.date === date),
    today,
  }

  return (
    <div ref={page} className='flex w-full flex-col gap-8 pt-8'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        <div className='flex min-w-0 flex-col gap-1'>
          <h1
            ref={heading}
            tabIndex={-1}
            className='font-display text-3xl outline-none'
          >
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
      {actionError && <Alert tone='error'>{actionError}</Alert>}
      {cooked && undoable && (
        <Alert
          tone='success'
          action={
            <Button
              ref={undoButton}
              variant='secondary'
              size='sm'
              icon={Undo2}
              loading={undoing}
              onClick={undoCook}
            >
              Undo
            </Button>
          }
        >
          {cooked.message}
        </Alert>
      )}

      {switching && <PlanScopeLoading scope={plan.scope} />}
      {!switching && grid && <WeekGrid {...view} />}
      {!switching && !grid && list && (
        <ol className='grid grid-cols-2 gap-x-6 gap-y-8'>
          {days.map(date => (
            <li key={date}>
              <WeekDayMeals
                {...actions}
                date={date}
                meals={view.mealsOn(date)}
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
