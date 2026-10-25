import { useEffect, useId, useRef, useState } from 'react'
import {
  CalendarDays,
  CalendarPlus,
  Plus,
  ShoppingCart,
  Undo2,
} from 'lucide-react'
import Link from 'next/link'
import { MealDay } from './meal-day'
import { NextMeal } from './next-meal'
import { type AddDish, type CookMeal, mealKey, type RemoveMeal } from './types'
import { Alert, Button, buttonStyles, LogoLoader } from '@/components/common'
import {
  planOwner,
  PlanScopeLoading,
  PlanScopeSwitch,
  usePlanScope,
} from '@/components/plan-scope'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import {
  useMealPlanApis,
  usePlannedMealsScope,
  usePlannedMealsStatus,
  useUpcomingMeals,
} from '@/hooks/use-planned-meals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import {
  groupByDay,
  isMealOver,
  mealWhen,
  throughDay,
  toDateKey,
} from '@/utils/meal-schedule'
import type { PlanScopeName } from '@/schemas/household-schema'

const isLoading = (status: string) => status === 'idle' || status === 'loading'

// Each meal's More button, which carries the meal's key
const MORE_BUTTONS = 'button[data-meal]'

type CookedFrom = Parameters<CookMeal>[1]

// The meal last marked cooked, which can still be put back on the plan it
// was on
type Cooked = {
  ids: number[]
  key: string
  when: string
  from: CookedFrom
  scope?: PlanScopeName
}

const buttonsIn = (element: HTMLElement | null, selector: string) => [
  ...(element?.querySelectorAll<HTMLButtonElement>(selector) ?? []),
]

const messageOf = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

// Such as "5 meals planned through Friday". A main and a side for the same
// dinner count as one meal.
function planSummary(count: number, lastDay: string, now: Date) {
  const meals = `${count} ${count === 1 ? 'meal' : 'meals'} planned`
  return `${meals} ${throughDay(lastDay, now)}`
}

/**
 * The signed-in home page: what's coming up on the meal plan, with the next
 * meal first and in focus.
 */
export function UpcomingMeals() {
  const recipes = useRecipes()
  const recipesStatus = useRecipesStatus()
  const planStatus = usePlannedMealsStatus()
  const planShown = usePlannedMealsScope()
  const plan = usePlanScope()
  const upcoming = useUpcomingMeals()
  const { removeMeal, setCooked } = useMealPlanApis()
  const { openModal } = useModals()
  const now = useNow()
  const [removing, setRemoving] = useState<ReadonlySet<number>>(new Set())
  const [cooking, setCooking] = useState<ReadonlySet<string>>(new Set())
  const [cooked, setCookedMeal] = useState<Cooked>()
  const [undoing, setUndoing] = useState(false)
  const [actionError, setActionError] = useState<string>()
  const headingId = useId()
  const page = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const agenda = useRef<HTMLOListElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  // The meal a recipe came off, and where its More button was in the list
  const removedFrom = useRef<{ key: string; index: number }>(undefined)
  // Where focus goes once a meal is marked cooked, or put back on the plan
  const focusAfterCook = useRef<'undo' | { key: string; from: CookedFrom }>(
    undefined,
  )

  // After a recipe comes off the plan, focus moves to its meal's More button
  // while the meal has others, then to the next meal's, or to the page
  // heading when none are left
  useEffect(() => {
    const from = removedFrom.current
    if (from === undefined) return
    removedFrom.current = undefined
    const buttons = buttonsIn(agenda.current, MORE_BUTTONS)
    const next =
      buttons.find(button => button.dataset.meal === from.key) ??
      buttons[Math.min(from.index, buttons.length - 1)]
    ;(next ?? heading.current)?.focus()
  })

  // A meal marked cooked leaves the plan, so focus moves to Undo. Put back,
  // focus returns to where it was marked: the Up next card's Mark cooked
  // button, or the meal's More button.
  useEffect(() => {
    const target = focusAfterCook.current
    if (target === undefined) return
    focusAfterCook.current = undefined
    const button =
      target === 'undo'
        ? undoButton.current
        : ((target.from === 'card'
            ? buttonsIn(page.current, 'button[data-cook]').find(
                cookButton => cookButton.dataset.cook === target.key,
              )
            : undefined) ??
          buttonsIn(agenda.current, MORE_BUTTONS).find(
            more => more.dataset.meal === target.key,
          ))
    ;(button ?? heading.current)?.focus()
  })

  // Another plan, just chosen, loads under the switch
  const switching = isLoading(planStatus) && planShown !== undefined
  if (isLoading(recipesStatus) || (isLoading(planStatus) && !switching)) {
    return <LogoLoader />
  }

  // Left open overnight, yesterday's meals wait for the next refresh to go
  const today = toDateKey(now)
  const meals = upcoming.filter(meal => meal.date >= today)
  const days = groupByDay(meals)
  const comingUp = days
    .flatMap(day => day.slots)
    .filter(group => !isMealOver(group, now))
  const next = comingUp.at(0)
  const lastDay = comingUp.at(-1)?.date ?? today
  // Only meals over earlier today can be left once nothing is coming up
  const onlyEarlier = meals.length > 0 && !next

  const addRecipe = () => {
    openModal('RecipeModal', {})
  }

  const addDish: AddDish = ({ date, slot }) => {
    openModal('AddDishModal', { date, slot })
  }

  const remove: RemoveMeal = async meal => {
    const key = mealKey(meal)
    const index = buttonsIn(agenda.current, MORE_BUTTONS).findIndex(
      button => button.dataset.meal === key,
    )
    setActionError(undefined)
    setRemoving(current => new Set(current).add(meal.id))
    try {
      await removeMeal(meal.id)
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

  // Every recipe of the meal is cooked together
  const cook: CookMeal = async (group, from) => {
    const key = mealKey(group)
    const ids = group.meals.map(meal => meal.id)
    setActionError(undefined)
    setCooking(current => new Set(current).add(key))
    try {
      await setCooked(ids, true)
      setCookedMeal({
        ids,
        key,
        when: mealWhen(group, now),
        from,
        scope: planShown,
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
      await setCooked(cooked.ids, false)
      setCookedMeal(undefined)
      focusAfterCook.current = { key: cooked.key, from: cooked.from }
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

  return (
    <div ref={page} className='flex w-full flex-col gap-8 pt-8'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        {/* Narrows to the page, so a long household name wraps */}
        <div className='min-w-0'>
          <h1
            ref={heading}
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
          {!switching && comingUp.length > 0 && (
            <p className='mt-1 text-sm text-text-secondary'>
              {planSummary(comingUp.length, lastDay, now)}
            </p>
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
          {/* Only while its plan shows, as that's the plan it goes back on */}
          {cooked && cooked.scope === planShown && (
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
              {`${cooked.when} is marked cooked and off the plan.`}
            </Alert>
          )}

          {recipesStatus === 'ready' &&
            planStatus === 'ready' &&
            meals.length === 0 && (
              <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-dark px-6 py-16 text-center'>
                <CalendarDays className='size-12 text-text-tertiary' />
                <div>
                  <h2 className='text-xl font-semibold'>Nothing planned yet</h2>
                  <p className='mt-1 max-w-sm text-text-secondary'>
                    {recipes.length > 0
                      ? 'Pick meals from your recipes and choose when to have them. The next one shows up here.'
                      : 'Save a few recipes, then plan when to have them. The next meal shows up here.'}
                  </p>
                </div>
                {recipes.length > 0 ? (
                  <Link href='/plan' className={buttonStyles({ size: 'lg' })}>
                    <CalendarPlus aria-hidden className='size-5' />
                    Plan meals
                  </Link>
                ) : (
                  <Button size='lg' icon={Plus} onClick={addRecipe}>
                    Add your first recipe
                  </Button>
                )}
              </div>
            )}

          {next && (
            <NextMeal
              group={next}
              now={now}
              cooking={cooking.has(mealKey(next))}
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
            <section
              aria-labelledby={headingId}
              className='flex flex-col gap-4'
            >
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <h2
                  id={headingId}
                  className='font-display text-2xl sm:text-3xl'
                >
                  {onlyEarlier ? 'Earlier today' : 'Coming up'}
                </h2>
                {!onlyEarlier && (
                  <Link
                    href='/plan'
                    className={buttonStyles({ variant: 'ghost', size: 'sm' })}
                  >
                    <CalendarPlus aria-hidden className='size-4' />
                    Plan more
                  </Link>
                )}
              </div>
              <ol ref={agenda} className='border-t border-border-light'>
                {days.map(day => (
                  <MealDay
                    key={day.date}
                    day={day}
                    now={now}
                    next={next?.date === day.date ? next : undefined}
                    removing={removing}
                    cooking={cooking}
                    onRemove={remove}
                    onCook={cook}
                    onAddDish={addDish}
                  />
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </div>
  )
}
