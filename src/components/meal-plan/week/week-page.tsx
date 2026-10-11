'use client'

import { useEffect, useState } from 'react'
import { CalendarPlus, ChevronLeft, ChevronRight, History } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { WeekDay } from './week-day'
import { Alert, Button, buttonStyles, LogoLoader } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import {
  type UpcomingMeal,
  useMealsFromToday,
  usePlannedMealsStatus,
} from '@/hooks/use-planned-meals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { dateKeySchema, type PlannedMeal } from '@/schemas/meal-plan-schema'
import { fetchPlannedMeals } from '@/utils/meal-plan-api'
import {
  addDays,
  daysFrom,
  type MealTime,
  shortDate,
  toDateKey,
  weekStart,
} from '@/utils/meal-schedule'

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

const navLink = buttonStyles({ variant: 'secondary', size: 'sm' })

function Week({ start: asked }: Readonly<{ start?: string }>) {
  const now = useNow()
  const today = toDateKey(now)
  const recipes = useRecipes()
  const recipesStatus = useRecipesStatus()
  const planStatus = usePlannedMealsStatus()
  const fromToday = useMealsFromToday()
  const { openModal } = useModals()
  const [past, setPast] = useState<Past>()

  const start = weekStart(
    dateKeySchema.safeParse(asked).success && asked ? asked : today,
  )
  const days = daysFrom(start, 7)
  const end = days[6]
  const thisWeek = start === weekStart(today)
  // Days before today come from the server; the rest are on the plan
  const pastTo = end < today ? end : addDays(today, -1)
  const pastKey = start < today ? `${start} ${pastTo}` : undefined

  useEffect(() => {
    if (!pastKey) return
    let cancelled = false
    const [from, to] = pastKey.split(' ')
    fetchPlannedMeals(from, to).then(
      meals => {
        if (!cancelled) setPast({ key: pastKey, meals })
      },
      () => {
        if (!cancelled) setPast({ key: pastKey, failed: true })
      },
    )
    return () => {
      cancelled = true
    }
  }, [pastKey])

  if (isLoading(recipesStatus) || isLoading(planStatus)) return <LogoLoader />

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

  return (
    <div className='flex w-full flex-col gap-6 pt-8'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        <div>
          <h1 className='text-3xl font-bold tracking-tight'>
            {thisWeek ? 'This week' : `Week of ${shortDate(start)}`}
          </h1>
          <p className='mt-1 text-sm text-text-secondary'>
            {`${shortDate(start)} to ${shortDate(end)}`}
            {!pastLoading && ` · ${weekSummary(shown)}`}
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <Link href='/cooked' className={navLink}>
            <History aria-hidden className='size-4' />
            Cooked meals
          </Link>
          {end >= today && (
            <Button
              variant='secondary'
              size='sm'
              icon={CalendarPlus}
              onClick={() => openModal('GenerateMealsModal', {})}
            >
              Plan meals
            </Button>
          )}
        </div>
      </header>

      <nav
        aria-label='Weeks'
        className='flex items-center justify-between gap-2'
      >
        <Link href={`/week?start=${addDays(start, -7)}`} className={navLink}>
          <ChevronLeft aria-hidden className='size-4' />
          Last week
        </Link>
        {!thisWeek && (
          <Link href='/week' className={navLink}>
            This week
          </Link>
        )}
        <Link href={`/week?start=${addDays(start, 7)}`} className={navLink}>
          Next week
          <ChevronRight aria-hidden className='size-4' />
        </Link>
      </nav>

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

      <ol className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7'>
        {days.map(date => (
          <WeekDay
            key={date}
            date={date}
            meals={
              date < today && pastLoading
                ? undefined
                : shown.filter(meal => meal.date === date)
            }
            isToday={date === today}
            now={now}
            onAddDish={addDish}
          />
        ))}
      </ol>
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
