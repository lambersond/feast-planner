import { useId, useMemo } from 'react'
import { CalendarDays, Plus, Shuffle } from 'lucide-react'
import { MealFilters } from './meal-filters'
import { MealRow } from './meal-row'
import { Alert } from '@/components/common/alert'
import { Button } from '@/components/common/button'
import { Modal } from '@/components/common/modal'
import { Spinner } from '@/components/common/spinner'
import { useMealPlan } from '@/hooks/use-meal-plan'
import { useModals } from '@/hooks/use-modals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import {
  matchingRecipes,
  pickMeals,
  swapMeal,
  tagsByUse,
} from '@/utils/pick-meals'
import type { GenerateMealsProps } from './types'

function recipeCount(count: number) {
  return `${count} ${count === 1 ? 'recipe' : 'recipes'}`
}

function matchSummary(
  matches: number,
  total: number,
  tags: string[],
  all: boolean,
) {
  if (tags.length === 0) return `Picking from all ${recipeCount(total)}`
  if (tags.length === 1) return `${recipeCount(matches)} tagged ${tags[0]}`
  return `${recipeCount(matches)} with ${all ? 'all' : 'any'} of these tags`
}

/** Picks a number of meals for the week, optionally only ones with tags. */
export function GenerateMealsModal({
  open = true,
}: Readonly<GenerateMealsProps>) {
  const { closeModal, openModal } = useModals()
  const recipes = useRecipes()
  const status = useRecipesStatus()
  const allTags = useMemo(() => tagsByUse(recipes), [recipes])
  const { plan, meals, update, setMeals } = useMealPlan()
  const headingId = useId()

  // Tags since removed from every recipe no longer filter anything
  const tags = plan.tags.filter(tag => allTags.includes(tag))
  const candidates = matchingRecipes(recipes, tags, plan.match)
  const planned = new Set(meals.map(meal => meal.id))
  const canSwap = candidates.some(recipe => !planned.has(recipe.id))
  // The plan holds every recipe that matches, and still has room
  const ranOut =
    meals.length < plan.count &&
    !canSwap &&
    meals.every(meal => candidates.includes(meal))

  const onClose = () => {
    closeModal('GenerateMealsModal')
  }

  const addRecipe = () => {
    onClose()
    openModal('RecipeModal', {})
  }

  const loading = status === 'idle' || status === 'loading'

  return (
    <Modal
      title='Plan meals'
      description='Pick meals for the week from your recipes.'
      isOpen={open}
      onClose={onClose}
    >
      {loading && (
        <div className='flex justify-center py-16'>
          <Spinner label='Loading your recipes' />
        </div>
      )}

      {status === 'error' && (
        <Alert tone='error'>
          Your recipes couldn’t be loaded. Refresh the page to try again.
        </Alert>
      )}

      {status === 'ready' && recipes.length === 0 && (
        <div className='flex flex-col items-center gap-4 py-10 text-center'>
          <CalendarDays className='size-10 text-slate-500' />
          <p className='max-w-xs text-slate-300'>
            Save a few recipes first, then come back to plan your meals.
          </p>
          <Button icon={Plus} onClick={addRecipe}>
            Add a recipe
          </Button>
        </div>
      )}

      {status === 'ready' && recipes.length > 0 && (
        <div className='flex flex-col gap-6'>
          <MealFilters
            plan={plan}
            tags={tags}
            allTags={allTags}
            onChange={update}
          />

          <div className='flex flex-col gap-2'>
            <Button
              size='lg'
              icon={Shuffle}
              disabled={candidates.length === 0}
              onClick={() => setMeals(pickMeals(candidates, plan.count))}
              className='w-full'
            >
              {meals.length > 0 ? 'Pick again' : 'Pick meals'}
            </Button>
            <p
              className='text-center text-xs text-slate-400'
              aria-live='polite'
            >
              {matchSummary(
                candidates.length,
                recipes.length,
                tags,
                plan.match === 'all',
              )}
            </p>
          </div>

          {meals.length > 0 && (
            <section
              aria-labelledby={headingId}
              className='flex flex-col gap-3'
            >
              <h3 id={headingId} className='text-base font-semibold'>
                Your meals
              </h3>
              <ol className='flex flex-col gap-2'>
                {meals.map((meal, index) => (
                  <MealRow
                    key={meal.id}
                    meal={meal}
                    number={index + 1}
                    canSwap={canSwap}
                    onSwap={() => setMeals(swapMeal(meals, index, candidates))}
                    onRemove={() => setMeals(meals.toSpliced(index, 1))}
                    onNavigate={onClose}
                  />
                ))}
              </ol>
              {ranOut && (
                <p className='text-sm text-slate-400'>
                  That’s every matching recipe. Add more recipes or tags to fill
                  the rest.
                </p>
              )}
            </section>
          )}
        </div>
      )}
    </Modal>
  )
}
