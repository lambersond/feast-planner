import { useId, useState } from 'react'
import { CookingPot, Plus, Shuffle } from 'lucide-react'
import Link from 'next/link'
import { plannedFor } from '../utils'
import { DishRow } from './dish-row'
import { PantryPicks } from './pantry-picks'
import { useAddDish } from './use-add-dish'
import { usePantryPicks } from './use-pantry-picks'
import { usePickDish } from './use-pick-dish'
import { findDishes, mealWith, noDishesNote } from './utils'
import {
  Alert,
  Button,
  CircularLoader,
  Input,
  Modal,
} from '@/components/common'
import { WHAT_YOU_CAN_MAKE } from '@/components/pantry-suggestions/constants'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import { useUpcomingMeals } from '@/hooks/use-planned-meals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { useVariety } from '@/hooks/use-variety'
import { mealWhen } from '@/utils/meal-schedule'
import type { AddDishProps, DishRowProps } from './types'
import type { RecipeSummary } from '@/schemas/types'

/**
 * Another recipe to have with a planned meal, such as a side with dinner,
 * on the plan the meal is on: one of the recipes the person can plan with,
 * their household's too, found by name or tag, or one picked for them that
 * they haven't had lately. For a meal with nothing planned yet, it offers
 * the few that use most of what's in the pantry first, and at the end, a
 * link to all the pantry can make, on the pantry page.
 */
export function AddDishModal({
  open = true,
  date,
  slot,
}: Readonly<AddDishProps>) {
  const { closeModal, openModal } = useModals()
  const recipes = useRecipes()
  const status = useRecipesStatus()
  const upcoming = useUpcomingMeals()
  const { repeatNote } = useVariety()
  const now = useNow()
  const [query, setQuery] = useState('')
  const searchId = useId()

  const onClose = () => {
    closeModal('AddDishModal')
  }

  const addRecipe = () => {
    onClose()
    openModal('RecipeModal', {})
  }

  const when = mealWhen({ date, slot }, now)
  const planned = plannedFor(upcoming, { date, slot })
  const inMeal = new Set(planned.map(meal => meal.recipe.id))
  const words = query.trim().toLowerCase()
  const found = findDishes(recipes, inMeal, words)
  const { shownPick, pickOne } = usePickDish(found, inMeal)
  const { adding, error, add } = useAddDish({ date, slot }, onClose)
  const pantryPicks = usePantryPicks(
    planned.length === 0 && recipes.length > 0,
    words,
  )
  // Your recipes is set apart from what's offered above it
  const apart = shownPick !== undefined || pantryPicks.status !== 'hidden'

  const row = (
    recipe: RecipeSummary,
    shown: Pick<DishRowProps, 'picked' | 'pantryNote'> = {},
  ) => (
    <DishRow
      key={recipe.id}
      recipe={recipe}
      {...shown}
      note={repeatNote(recipe.id)}
      adding={adding === recipe.id}
      disabled={adding !== undefined}
      onAdd={() => add(recipe)}
    />
  )

  const loading = status === 'idle' || status === 'loading'

  return (
    <Modal
      title='Add a dish'
      subtitle={
        <p className='text-sm text-text-secondary'>
          {mealWith(
            when,
            planned.map(meal => meal.recipe.title),
          )}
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

      {status === 'ready' && recipes.length === 0 && (
        <div className='flex flex-col items-center gap-4 py-10 text-center'>
          <CookingPot className='size-10 text-text-tertiary' />
          <p className='max-w-xs text-text-secondary'>
            Save a few recipes first, then come back to add one to this meal.
          </p>
          <Button icon={Plus} onClick={addRecipe}>
            Add a recipe
          </Button>
        </div>
      )}

      {status === 'ready' && recipes.length > 0 && (
        <div className='flex flex-col gap-4'>
          <div className='flex flex-wrap items-end gap-2'>
            <Input
              name={searchId}
              type='search'
              label='Search your recipes'
              placeholder='Name or tag'
              value={query}
              onChange={event => setQuery(event.target.value)}
              hideError
              containerClassName='min-w-48 flex-1'
            />
            <Button
              variant='secondary'
              icon={Shuffle}
              disabled={found.length === 0 || adding !== undefined}
              onClick={pickOne}
              className='mt-1'
            >
              {shownPick ? 'Pick another' : 'Pick one for me'}
            </Button>
          </div>

          {error && <Alert tone='error'>{error}</Alert>}

          {shownPick && (
            <section
              aria-label='Picked for you'
              className='flex flex-col gap-2'
            >
              <h3 className='text-sm font-semibold text-text-secondary'>
                Picked for you
              </h3>
              <ul>{row(shownPick, { picked: true })}</ul>
            </section>
          )}

          <PantryPicks
            state={pantryPicks}
            row={(recipe, pantryNote) => row(recipe, { pantryNote })}
          />

          {found.length > 0 ? (
            <div className='flex flex-col gap-2'>
              {apart && (
                <h3 className='text-sm font-semibold text-text-secondary'>
                  Your recipes
                </h3>
              )}
              <ul aria-label='Your recipes' className='flex flex-col gap-2'>
                {found.map(recipe => row(recipe))}
              </ul>
            </div>
          ) : (
            <p className='py-6 text-center text-text-secondary'>
              {noDishesNote(query)}
            </p>
          )}
        </div>
      )}

      {/* For a side, the pantry's suggestions aren't what's wanted */}
      {planned.length === 0 && (
        <p className='mt-4 border-t border-border-light pt-2 text-center'>
          <Link
            href={`/pantry#${WHAT_YOU_CAN_MAKE}`}
            onClick={onClose}
            className='inline-flex min-h-11 items-center px-3 font-semibold text-primary hover:underline'
          >
            See what you can make from your pantry
          </Link>
        </p>
      )}
    </Modal>
  )
}
