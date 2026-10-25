import { useId, useState } from 'react'
import clsx from 'clsx'
import { CookingPot, Plus, Shuffle } from 'lucide-react'
import {
  Alert,
  Button,
  CircularLoader,
  Input,
  Modal,
} from '@/components/common'
import { AddedBy } from '@/components/recipe/added-by'
import { RecipePicture } from '@/components/recipe/recipe-picture'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import { useMealPlanApis, useUpcomingMeals } from '@/hooks/use-planned-meals'
import { useDataApis, useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { useVariety } from '@/hooks/use-variety'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import { MealPlanError } from '@/utils/meal-plan-api'
import { mealWhen } from '@/utils/meal-schedule'
import { pickMeals } from '@/utils/pick-meals'
import type { AddDishProps } from './types'
import type { RecipeSummary } from '@/schemas/recipe-schema'

const listOf = (titles: string[]) =>
  new Intl.ListFormat('en-US', { type: 'conjunction' }).format(titles)

// Whether the API said what to do, such as sign in again
const saysWhy = (error: unknown): error is MealPlanError =>
  error instanceof MealPlanError &&
  (error.status === 401 || error.status === 404)

// A recipe whose title or one of whose tags has the words searched for
function matches(recipe: RecipeSummary, words: string) {
  return (
    recipe.title.toLowerCase().includes(words) ||
    recipe.tags.some(tag => tag.toLowerCase().includes(words))
  )
}

type DishRowProps = {
  recipe: RecipeSummary
  /** Why it might seem a repeat, such as when it was last had. */
  note?: string
  /** Whether it was picked for them, so it stands out. */
  picked?: boolean
  adding: boolean
  disabled: boolean
  onAdd: VoidFunction
}

function DishRow({
  recipe,
  note,
  picked = false,
  adding,
  disabled,
  onAdd,
}: Readonly<DishRowProps>) {
  const time = formatMinutes(totalMinutes(recipe))
  const details = [time, ...recipe.tags.slice(0, 3)].filter(Boolean).join(' · ')

  return (
    <li
      className={clsx(
        'flex items-center gap-3 rounded-xl border bg-card p-2 shadow-card',
        picked ? 'border-primary/60' : 'border-border-light',
      )}
    >
      <div className='relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-tertiary text-text-tertiary'>
        <RecipePicture
          src={recipe.imageUrl}
          sizes='48px'
          iconClassName='size-5'
        />
      </div>
      <div className='min-w-0 flex-1'>
        <p className='line-clamp-2 font-medium text-text-primary'>
          {recipe.title}
        </p>
        <AddedBy addedBy={recipe.addedBy} />
        {details && (
          <p className='mt-0.5 truncate text-xs text-text-secondary'>
            {details}
          </p>
        )}
        {note && <p className='text-xs text-text-secondary'>{note}</p>}
      </div>
      <Button
        variant='secondary'
        size='sm'
        icon={Plus}
        loading={adding}
        disabled={disabled}
        aria-label={`Add ${recipe.title}`}
        onClick={onAdd}
      >
        Add
      </Button>
    </li>
  )
}

/**
 * Another recipe to have with a planned meal, such as a side with dinner,
 * on the plan the meal is on: one of the recipes the person can plan with,
 * their household's too, found by name or tag, or one picked for them that
 * they haven't had lately.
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
  const { planMeals } = useMealPlanApis()
  const { refreshRecipes } = useDataApis()
  const { weigh, repeatNote } = useVariety()
  const now = useNow()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<RecipeSummary>()
  const [adding, setAdding] = useState<number>()
  const [error, setError] = useState<string>()
  const searchId = useId()

  const onClose = () => {
    closeModal('AddDishModal')
  }

  const addRecipe = () => {
    onClose()
    openModal('RecipeModal', {})
  }

  const when = mealWhen({ date, slot }, now)
  const planned = upcoming.filter(
    meal => meal.date === date && meal.slot === slot,
  )
  const inMeal = new Set(planned.map(meal => meal.recipe.id))
  const words = query.trim().toLowerCase()
  const found = recipes
    .filter(recipe => !inMeal.has(recipe.id) && matches(recipe, words))
    .toSorted((a, b) => a.title.localeCompare(b.title))
  const shownPick = picked && !inMeal.has(picked.id) ? picked : undefined

  // Picks from what's found, favoring recipes not had lately, and another
  // one than last time when there is another
  const pickOne = () => {
    const others = found.filter(recipe => recipe.id !== shownPick?.id)
    const [recipe] = pickMeals(others.length > 0 ? others : found, 1, weigh)
    setPicked(recipe)
  }

  const add = async (recipe: RecipeSummary) => {
    setError(undefined)
    setAdding(recipe.id)
    try {
      await planMeals([{ recipeId: recipe.id, date, slot }])
      onClose()
    } catch (error_) {
      // Deleted elsewhere: once the recipes reload, it drops out of the list
      if (error_ instanceof MealPlanError && error_.status === 404) {
        refreshRecipes()
      }
      setError(
        saysWhy(error_)
          ? error_.message
          : 'That dish couldn’t be added. Try again.',
      )
      setAdding(undefined)
    }
  }

  const row = (recipe: RecipeSummary, picked = false) => (
    <DishRow
      key={recipe.id}
      recipe={recipe}
      picked={picked}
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
          {planned.length > 0
            ? `${when}, with ${listOf(planned.map(meal => meal.recipe.title))}`
            : when}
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
              <ul>{row(shownPick, true)}</ul>
            </section>
          )}

          {found.length > 0 ? (
            <div className='flex flex-col gap-2'>
              {/* Set apart from the one picked */}
              {shownPick && (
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
              {words
                ? `None of your recipes match “${query.trim()}”.`
                : 'All your recipes are in this meal already.'}
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}
