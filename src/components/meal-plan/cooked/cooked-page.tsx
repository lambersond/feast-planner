'use client'

import { useEffect, useId, useState } from 'react'
import { CalendarPlus, History } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import {
  Alert,
  Button,
  buttonStyles,
  IconButton,
  LogoLoader,
} from '@/components/common'
import {
  notePlanScope,
  planOwner,
  PlanScopeLoading,
  PlanScopeSwitch,
  usePlanScope,
} from '@/components/plan-scope'
import { RecipePicture } from '@/components/recipe/recipe-picture'
import { MEAL_SLOTS } from '@/constants'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { caloriesLabel } from '@/utils/calories'
import { fetchCookedMeals } from '@/utils/meal-plan-api'
import {
  addDays,
  dayName,
  daysBetween,
  type MealTime,
  mealWhen,
  shortDate,
  SLOT_LABELS,
  toDateKey,
} from '@/utils/meal-schedule'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { CookedMeal } from '@/schemas/meal-plan-schema'
import type { RecipeSummary } from '@/schemas/recipe-schema'

// How many days each look further back covers
const WINDOW_DAYS = 90

type Loaded = {
  /** The plan asked for, and the household changes counted then, as `loadKey` has them. */
  key: string
} & (
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready'
      meals: CookedMeal[]
      /** The plan they're from, which the earlier ones come from too. */
      scope: PlanScopeName
      /** The first day loaded. */
      since: string
      /** Whether anything was cooked before it. */
      earlier: boolean
    }
)

type CookedDish = CookedMeal & {
  cookedOn: string
  /**
   * Its recipe, while it's in the library. One that whoever it came from
   * took with them on leaving the household is out of sight, so the meal
   * shows by the name the plan kept.
   */
  recipe?: RecipeSummary
}

const titleOf = (dish: CookedDish) => dish.recipe?.title ?? dish.title

// Such as "Yesterday" or "Friday", then the date once it's a week back
function cookedDay(date: string, now: Date) {
  const days = daysBetween(date, toDateKey(now))
  if (days === 1) return 'Yesterday'
  return days < 7
    ? dayName(date, now)
    : `${dayName(date, now)}, ${shortDate(date)}`
}

// Such as "dinner tomorrow", to go in the middle of a sentence
function mealPhrase(time: MealTime, now: Date) {
  const when = mealWhen(time, now)
  return when.charAt(0).toLowerCase() + when.slice(1)
}

/** The recipes cooked most often, if any were cooked more than once. */
function mostCooked(dishes: CookedDish[]) {
  const counts = new Map<number, { title: string; times: number }>()
  for (const dish of dishes) {
    const seen = counts.get(dish.recipeId)
    counts.set(dish.recipeId, {
      title: titleOf(dish),
      times: (seen?.times ?? 0) + 1,
    })
  }
  return [...counts.values()]
    .filter(({ times }) => times > 1)
    .toSorted((a, b) => b.times - a.times || a.title.localeCompare(b.title))
    .slice(0, 3)
}

function DishRow({
  dish,
  onPlan,
}: Readonly<{ dish: CookedDish; onPlan: (recipe: RecipeSummary) => void }>) {
  const { recipe } = dish

  return (
    <li className='flex min-h-14 items-center gap-3 px-3 py-2'>
      <div className='relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-tertiary text-text-tertiary'>
        <RecipePicture
          src={recipe?.imageUrl ?? ''}
          sizes='36px'
          iconClassName='size-4'
        />
      </div>
      {recipe ? (
        <>
          <Link
            href={`/recipes/${recipe.id}`}
            className='line-clamp-2 min-w-0 flex-1 font-medium text-text-primary hover:underline'
          >
            {recipe.title}
          </Link>
          <IconButton
            icon={CalendarPlus}
            tooltip='Add to plan'
            label={`Add ${recipe.title} to the plan again`}
            intent='text-secondary'
            onClick={() => onPlan(recipe)}
          />
        </>
      ) : (
        // Out of sight, so there's no page to open or recipe to plan
        <p className='line-clamp-2 min-w-0 flex-1 font-medium text-text-primary'>
          {dish.title}
        </p>
      )}
    </li>
  )
}

function CookedDay({
  date,
  dishes,
  now,
  onPlan,
}: Readonly<{
  date: string
  dishes: CookedDish[]
  now: Date
  onPlan: (recipe: RecipeSummary) => void
}>) {
  const headingId = useId()
  const calories = caloriesLabel(dishes)

  return (
    <li>
      <section aria-labelledby={headingId} className='flex flex-col gap-2'>
        <div className='flex items-baseline justify-between gap-2'>
          <h2
            id={headingId}
            className='text-sm font-semibold text-text-primary'
          >
            {cookedDay(date, now)}
          </h2>
          {calories && (
            <p
              title='One serving of each dish'
              className='text-xs text-text-secondary'
            >
              {calories}
            </p>
          )}
        </div>
        <div className='divide-y divide-border-light overflow-hidden rounded-xl border border-border-light bg-card'>
          {MEAL_SLOTS.toReversed().map(slot => {
            const meal = dishes.filter(dish => dish.slot === slot)
            if (meal.length === 0) return
            return (
              <div key={slot} className='py-1'>
                <p className='px-3 pt-1 text-sm font-semibold text-text-secondary'>
                  {SLOT_LABELS[slot]}
                </p>
                <ul>
                  {meal.map(dish => (
                    <DishRow key={dish.id} dish={dish} onPlan={onPlan} />
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>
    </li>
  )
}

function CookedMeals() {
  const now = useNow()
  const today = toDateKey(now)
  const recipes = useRecipes()
  const recipesStatus = useRecipesStatus()
  const { openModal } = useModals()
  const plan = usePlanScope()
  // The plan chosen, loaded again when the person joins or leaves a household
  const loadKey = `${plan.scope} ${plan.householdChanges}`
  const [loaded, setLoaded] = useState<Loaded>({
    key: loadKey,
    status: 'loading',
  })
  const [loadingEarlier, setLoadingEarlier] = useState(false)
  const [error, setError] = useState<string>()
  const [planned, setPlanned] = useState<MealTime>()
  const { scope } = plan

  useEffect(() => {
    let cancelled = false
    const since = addDays(today, 1 - WINDOW_DAYS)
    fetchCookedMeals(scope, since, today).then(
      ({ meals, earlier, scope: used }) => {
        if (cancelled) return
        notePlanScope(scope, used)
        setLoaded({
          key: loadKey,
          status: 'ready',
          meals,
          scope: used,
          since,
          earlier,
        })
      },
      () => {
        if (!cancelled) setLoaded({ key: loadKey, status: 'error' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [loadKey, scope, today])

  // Another plan, just chosen, loads under the switch
  const switching = loaded.key !== loadKey && loaded.status !== 'loading'
  if (
    (loaded.status === 'loading' && !switching) ||
    recipesStatus === 'idle' ||
    recipesStatus === 'loading'
  ) {
    return <LogoLoader />
  }

  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]))
  // What was cooked stays, by name, once its recipe is out of sight
  const dishes: CookedDish[] =
    loaded.status === 'ready'
      ? loaded.meals.flatMap(meal =>
          meal.cookedOn
            ? [
                {
                  ...meal,
                  recipe: byId.get(meal.recipeId),
                  cookedOn: meal.cookedOn,
                },
              ]
            : [],
        )
      : []
  const days = [...new Set(dishes.map(dish => dish.cookedOn))]
  const meals = new Set(dishes.map(dish => `${dish.cookedOn} ${dish.slot}`))
  const favorites = mostCooked(dishes)

  const showEarlier = async () => {
    if (loaded.status !== 'ready') return
    const until = addDays(loaded.since, -1)
    const since = addDays(until, 1 - WINDOW_DAYS)
    setError(undefined)
    setLoadingEarlier(true)
    try {
      const older = await fetchCookedMeals(loaded.scope, since, until)
      // Another plan, chosen meanwhile, has its own
      setLoaded(current =>
        current === loaded
          ? {
              ...loaded,
              meals: [...loaded.meals, ...older.meals],
              since,
              earlier: older.earlier,
            }
          : current,
      )
    } catch {
      setError('Earlier meals couldn’t be loaded. Try again.')
    }
    setLoadingEarlier(false)
  }

  const planAgain = (recipe: RecipeSummary) => {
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
        {!switching && loaded.status === 'ready' && dishes.length > 0 && (
          <p className='mt-1 text-sm text-text-secondary'>
            {`${meals.size} ${meals.size === 1 ? 'meal' : 'meals'} cooked since ${shortDate(loaded.since)}`}
          </p>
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

          {favorites.length > 0 && (
            <p className='text-sm text-text-secondary'>
              <span className='font-medium text-text-primary'>
                Most cooked:{' '}
              </span>
              {favorites
                .map(({ title, times }) => `${title} ×${times}`)
                .join(' · ')}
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
              {days.map(date => (
                <CookedDay
                  key={date}
                  date={date}
                  dishes={dishes.filter(dish => dish.cookedOn === date)}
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
  const { status } = useSession()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <CookedMeals />
}
