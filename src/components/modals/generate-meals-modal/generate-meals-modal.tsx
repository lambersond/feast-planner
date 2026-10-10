import { useId, useMemo, useState } from 'react'
import { CalendarCheck, CalendarDays, Plus, Shuffle } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { MealFilters } from './meal-filters'
import { MealRow } from './meal-row'
import { ScheduleFields } from './schedule-fields'
import {
  Alert,
  Button,
  CircularLoader,
  Modal,
  ModalFooter,
} from '@/components/common'
import { useMealPlan } from '@/hooks/use-meal-plan'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import {
  useMealPlanApis,
  usePlannedMealsStatus,
  useUpcomingMeals,
} from '@/hooks/use-planned-meals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { daysBetween, daysFrom, toDateKey } from '@/utils/meal-schedule'
import { matchingRecipes, tagsByUse } from '@/utils/pick-meals'
import type { GenerateMealsProps } from './types'

// How far ahead meals can be planned, unless they're already further out
const DAYS_AHEAD = 28

function recipeCount(count: number) {
  return `${count} ${count === 1 ? 'recipe' : 'recipes'}`
}

function matchSummary(matches: number, total: number, filtered: boolean) {
  if (!filtered) return `Picking from all ${recipeCount(total)}`
  if (matches === 0) return 'No recipes match these tags'
  return `${matches} of ${recipeCount(total)} ${matches === 1 ? 'matches' : 'match'}`
}

/**
 * Picks meals from the user's recipes, optionally by tag, and schedules them
 * for meals of upcoming days, ready to add to the plan.
 */
export function GenerateMealsModal({
  open = true,
}: Readonly<GenerateMealsProps>) {
  const { closeModal, openModal } = useModals()
  const router = useRouter()
  const pathname = usePathname()
  const recipes = useRecipes()
  const status = useRecipesStatus()
  const planStatus = usePlannedMealsStatus()
  const upcoming = useUpcomingMeals()
  const { planMeals } = useMealPlanApis()
  const now = useNow()
  const allTags = useMemo(() => tagsByUse(recipes), [recipes])
  const { plan, start, picks, update, pick, swap, remove, move, clear } =
    useMealPlan()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const headingId = useId()

  // Tags since removed from every recipe no longer filter anything
  const tags = plan.tags.filter(tag => allTags.includes(tag))
  const exclude = plan.exclude.filter(tag => allTags.includes(tag))
  const candidates = matchingRecipes(recipes, {
    tags,
    match: plan.match,
    exclude,
  })
  const picked = new Set(picks.map(meal => meal.recipe.id))
  const canSwap = candidates.some(recipe => !picked.has(recipe.id))
  // The picks hold every recipe that matches, and there's still room
  const ranOut =
    picks.length < plan.count &&
    !canSwap &&
    picks.every(meal => candidates.includes(meal.recipe))

  const today = toDateKey(now)
  const latest = [start, ...picks.map(meal => meal.date)].toSorted().at(-1)
  const days = daysFrom(
    today,
    Math.max(DAYS_AHEAD, daysBetween(today, latest ?? today) + 1),
  )

  // What else is planned for the same meal, so moving a pick there is no surprise
  const sharedWith = (index: number) => {
    const { date, slot } = picks[index]
    return [
      ...upcoming.filter(meal => meal.date === date && meal.slot === slot),
      ...picks.filter(
        (meal, at) => at !== index && meal.date === date && meal.slot === slot,
      ),
    ].map(meal => meal.recipe.title)
  }

  const onClose = () => {
    closeModal('GenerateMealsModal')
  }

  const addRecipe = () => {
    onClose()
    openModal('RecipeModal', {})
  }

  const addToPlan = async () => {
    setSaving(true)
    setSaveError(undefined)
    try {
      await planMeals(
        picks.map(({ recipe, date, slot }) => ({
          recipeId: recipe.id,
          date,
          slot,
        })),
      )
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Your meals couldn’t be added. Try again.',
      )
      setSaving(false)
      return
    }
    clear()
    onClose()
    // The home page lists what's coming up, starting with the next meal
    if (pathname !== '/') router.push('/')
  }

  // Picks wait for the plan too, so they don't land on meals already planned.
  // If it fails to load, picking still works.
  const loading =
    status === 'idle' ||
    status === 'loading' ||
    (status === 'ready' && (planStatus === 'idle' || planStatus === 'loading'))
  const ready = !loading && status === 'ready' && recipes.length > 0

  return (
    <Modal
      title='Plan meals'
      subtitle={
        <p className='text-sm text-text-secondary'>
          Pick meals from your recipes, then choose when to have them.
        </p>
      }
      isOpen={open}
      onClose={onClose}
      width='md:w-xl!'
    >
      {loading && (
        <div className='py-16'>
          <CircularLoader label='Loading your recipes' />
        </div>
      )}

      {status === 'error' && (
        <Alert tone='error'>
          Your recipes couldn’t be loaded. Refresh the page to try again.
        </Alert>
      )}

      {!loading && status === 'ready' && recipes.length === 0 && (
        <div className='flex flex-col items-center gap-4 py-10 text-center'>
          <CalendarDays className='size-10 text-text-tertiary' />
          <p className='max-w-xs text-text-secondary'>
            Save a few recipes first, then come back to plan your meals.
          </p>
          <Button icon={Plus} onClick={addRecipe}>
            Add a recipe
          </Button>
        </div>
      )}

      {ready && (
        <div className='flex flex-col gap-6'>
          <MealFilters
            plan={plan}
            tags={tags}
            exclude={exclude}
            allTags={allTags}
            onChange={update}
          />

          <div className='flex flex-col gap-2'>
            <Button
              size='lg'
              icon={Shuffle}
              disabled={candidates.length === 0}
              onClick={() => pick(candidates)}
              className='w-full'
            >
              {picks.length > 0 ? 'Pick again' : 'Pick meals'}
            </Button>
            <p
              className='text-center text-xs text-text-secondary'
              aria-live='polite'
            >
              {matchSummary(
                candidates.length,
                recipes.length,
                tags.length + exclude.length > 0,
              )}
            </p>
          </div>

          {picks.length > 0 && (
            <section
              aria-labelledby={headingId}
              className='flex flex-col gap-3'
            >
              <h3 id={headingId} className='text-lg font-bold'>
                Your meals
              </h3>
              <ScheduleFields
                slots={plan.slots}
                start={start}
                days={days}
                now={now}
                onChange={update}
              />
              <ol className='flex flex-col gap-2'>
                {picks.map((meal, index) => (
                  <MealRow
                    key={meal.recipe.id}
                    meal={meal}
                    days={days}
                    now={now}
                    sharedWith={sharedWith(index)}
                    canSwap={canSwap}
                    onSwap={() => swap(index, candidates)}
                    onRemove={() => remove(index)}
                    onMove={time => move(index, time)}
                    onNavigate={onClose}
                  />
                ))}
              </ol>
              {ranOut && (
                <p className='text-sm text-text-secondary'>
                  That’s every matching recipe. Add more recipes or tags to fill
                  the rest.
                </p>
              )}
              {saveError && <Alert tone='error'>{saveError}</Alert>}
            </section>
          )}
        </div>
      )}

      {ready && picks.length > 0 && (
        <ModalFooter>
          <Button variant='secondary' disabled={saving} onClick={clear}>
            Clear
          </Button>
          <Button icon={CalendarCheck} loading={saving} onClick={addToPlan}>
            {`Add ${picks.length} ${picks.length === 1 ? 'meal' : 'meals'} to plan`}
          </Button>
        </ModalFooter>
      )}
    </Modal>
  )
}
