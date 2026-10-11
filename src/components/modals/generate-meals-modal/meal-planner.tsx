import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { CalendarCheck, Shuffle } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { MealFilters } from './meal-filters'
import { MealRow } from './meal-row'
import { ScheduleFields } from './schedule-fields'
import { Alert, Button, ModalFooter } from '@/components/common'
import { useMealPlan } from '@/hooks/use-meal-plan'
import { useNow } from '@/hooks/use-now'
import {
  useMealHistory,
  useMealPlanApis,
  useUpcomingMeals,
} from '@/hooks/use-planned-meals'
import { useDataApis, useRecipes } from '@/hooks/use-recipes'
import { MealPlanError } from '@/utils/meal-plan-api'
import {
  dayLabel,
  daysBetween,
  daysFrom,
  toDateKey,
} from '@/utils/meal-schedule'
import {
  FRESH_AFTER_DAYS,
  matchingRecipes,
  tagsByUse,
} from '@/utils/pick-meals'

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
 * for meals of upcoming days, ready to add to the plan. Shown once the
 * recipes and the plan have loaded.
 */
export function MealPlanner({ onClose }: Readonly<{ onClose: VoidFunction }>) {
  const router = useRouter()
  const pathname = usePathname()
  const recipes = useRecipes()
  const { refreshRecipes } = useDataApis()
  const upcoming = useUpcomingMeals()
  const history = useMealHistory()
  const { planMeals } = useMealPlanApis()
  const now = useNow()
  const allTags = useMemo(() => tagsByUse(recipes), [recipes])
  const { plan, start, picks, update, pick, swap, remove, move, clear } =
    useMealPlan()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const headingId = useId()
  const pickButton = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const removedAt = useRef<number>(undefined)
  // Where the person is, and whether the planner is still open, for when
  // saving finishes
  const latest = useRef({ pathname, open: true })

  useEffect(() => {
    latest.current.pathname = pathname
  }, [pathname])

  useEffect(() => {
    const current = latest.current
    current.open = true
    return () => {
      current.open = false
    }
  }, [])

  // After a meal is removed, focus moves to the next one's Remove button, or
  // back to picking when none are left
  useEffect(() => {
    const index = removedAt.current
    if (index === undefined) return
    removedAt.current = undefined
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>(
      'button[aria-label^="Remove "]',
    )
    const next = buttons?.[Math.min(index, buttons.length - 1)]
    ;(next ?? pickButton.current)?.focus()
  })

  // Tags since removed from every recipe no longer filter anything
  const tags = plan.tags.filter(tag => allTags.includes(tag))
  const exclude = plan.exclude.filter(tag => allTags.includes(tag))
  const filtered = tags.length + exclude.length > 0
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
  const latestDay = [start, ...picks.map(meal => meal.date)].toSorted().at(-1)
  const days = daysFrom(
    today,
    Math.max(DAYS_AHEAD, daysBetween(today, latestDay ?? today) + 1),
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

  // Why a pick might seem a repeat: it's planned already, or was had lately
  const repeatNote = (recipeId: number) => {
    const planned = upcoming.find(meal => meal.recipe.id === recipeId)
    if (planned)
      return `It’s on your plan for ${dayLabel(planned.date, now)} too`
    const had = history.get(recipeId)
    if (!had) return
    const days = daysBetween(had.lastHad, today)
    if (days >= FRESH_AFTER_DAYS) return
    return `You had it ${days === 1 ? 'yesterday' : `${days} days ago`}`
  }

  const removePick = (index: number) => {
    removedAt.current = index
    remove(index)
  }

  const clearPicks = () => {
    clear()
    pickButton.current?.focus()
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
      if (error instanceof MealPlanError && error.status === 404) {
        // Deleted elsewhere: once the recipes reload, it drops out of the picks
        refreshRecipes()
        setSaveError(
          'Some of these recipes have been deleted, so they’re taken out. Add the rest to try again.',
        )
      } else {
        setSaveError(
          error instanceof Error
            ? error.message
            : 'Your meals couldn’t be added. Try again.',
        )
      }
      setSaving(false)
      return
    }
    clear()
    // Closed while saving: leave the person where they are
    if (!latest.current.open) return
    onClose()
    // The home page lists what's coming up, starting with the next meal
    if (latest.current.pathname !== '/') router.push('/')
  }

  return (
    <>
      {/* Nothing changes while saving, so what's saved is what's shown */}
      <div className='flex flex-col gap-6' inert={saving}>
        <MealFilters
          plan={plan}
          tags={tags}
          exclude={exclude}
          allTags={allTags}
          onChange={update}
        />

        <div className='flex flex-col gap-2'>
          <Button
            ref={pickButton}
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
            {matchSummary(candidates.length, recipes.length, filtered)}
          </p>
        </div>

        {picks.length > 0 && (
          <section aria-labelledby={headingId} className='flex flex-col gap-3'>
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
            {/* Rows are keyed by place, so swapping a meal keeps focus on its row */}
            <ol ref={list} className='flex flex-col gap-2'>
              {picks.map((meal, index) => (
                <MealRow
                  key={index}
                  meal={meal}
                  days={days}
                  now={now}
                  sharedWith={sharedWith(index)}
                  note={repeatNote(meal.recipe.id)}
                  canSwap={canSwap}
                  onSwap={() => swap(index, candidates)}
                  onRemove={() => removePick(index)}
                  onMove={time => move(index, time)}
                  onNavigate={onClose}
                />
              ))}
            </ol>
            {ranOut && (
              <p className='text-sm text-text-secondary'>
                {filtered
                  ? 'That’s every recipe that matches. Loosen the tag filters or add recipes to fill the rest.'
                  : 'That’s every recipe you have. Add more to fill the rest.'}
              </p>
            )}
            {saveError && <Alert tone='error'>{saveError}</Alert>}
          </section>
        )}
      </div>

      {picks.length > 0 && (
        <ModalFooter>
          <Button variant='secondary' disabled={saving} onClick={clearPicks}>
            Clear
          </Button>
          <Button icon={CalendarCheck} loading={saving} onClick={addToPlan}>
            {`Add ${picks.length} ${picks.length === 1 ? 'meal' : 'meals'} to plan`}
          </Button>
        </ModalFooter>
      )}
    </>
  )
}
