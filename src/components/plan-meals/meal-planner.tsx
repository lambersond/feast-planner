import { useEffect, useId, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { CalendarCheck, Shuffle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { MealFilters } from './meal-filters'
import { MealRow } from './meal-row'
import { PlanSummary } from './plan-summary'
import { ScheduleFields } from './schedule-fields'
import { Alert, Button } from '@/components/common'
import { useMealPlan } from '@/hooks/use-meal-plan'
import { useNow } from '@/hooks/use-now'
import { useMealPlanApis, useUpcomingMeals } from '@/hooks/use-planned-meals'
import { useDataApis, useRecipes } from '@/hooks/use-recipes'
import { useVariety } from '@/hooks/use-variety'
import { MealPlanError } from '@/utils/meal-plan-api'
import {
  dayLabel,
  daysBetween,
  daysFrom,
  toDateKey,
} from '@/utils/meal-schedule'
import { matchingRecipes, tagsByUse } from '@/utils/pick-meals'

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

const mealCount = (count: number) =>
  `${count} ${count === 1 ? 'meal' : 'meals'}`

// Such as "Today, Oct 12 to Fri, Oct 16"
function dateRange(dates: string[], now: Date) {
  const sorted = dates.toSorted()
  const [first] = sorted
  const last = sorted.at(-1) ?? first
  return first === last
    ? dayLabel(first, now)
    : `${dayLabel(first, now)} to ${dayLabel(last, now)}`
}

/**
 * Picks meals from the user's recipes, optionally by tag, and schedules them
 * for meals of upcoming days, ready to add to the plan. Shown once the
 * recipes and the plan have loaded.
 *
 * The settings sit beside the picks on large screens. On phones they fold
 * into a summary, and a bar at the bottom of the screen adds the picks.
 */
export function MealPlanner() {
  const router = useRouter()
  const recipes = useRecipes()
  const { refreshRecipes } = useDataApis()
  const upcoming = useUpcomingMeals()
  const { repeatNote } = useVariety()
  const { planMeals } = useMealPlanApis()
  const now = useNow()
  const allTags = useMemo(() => tagsByUse(recipes), [recipes])
  const { plan, start, picks, update, pick, swap, remove, move, clear } =
    useMealPlan()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const [settingsShown, setSettingsShown] = useState(false)
  const settingsHeadingId = useId()
  const settingsId = useId()
  const headingId = useId()
  const pickButton = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const removedAt = useRef<number>(undefined)
  // Whether the page is still open when saving finishes
  const open = useRef(true)

  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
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
    // The home page lists what's coming up, starting with the next meal,
    // unless the person has gone somewhere else while saving
    if (open.current) router.push('/')
  }

  const range =
    picks.length > 0
      ? dateRange(
          picks.map(meal => meal.date),
          now,
        )
      : undefined

  return (
    <>
      {/* Nothing changes while saving, so what's saved is what's shown */}
      <div
        inert={saving}
        className={clsx(
          'flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8',
          // Room for the bar at the bottom
          picks.length > 0 && 'pb-24',
        )}
      >
        <section
          aria-labelledby={settingsHeadingId}
          className='flex flex-col gap-5 rounded-3xl border border-border-light bg-card p-5 shadow-card sm:p-6 lg:sticky lg:top-24 lg:w-96 lg:shrink-0'
        >
          <h2 id={settingsHeadingId} className='font-display text-2xl'>
            What to pick
          </h2>
          <PlanSummary
            plan={plan}
            tags={tags}
            exclude={exclude}
            start={start}
            now={now}
            expanded={settingsShown}
            controls={settingsId}
            onToggle={() => setSettingsShown(shown => !shown)}
          />
          {/* Always shown on large screens; on phones, when asked for */}
          <div
            id={settingsId}
            className={clsx(!settingsShown && 'max-lg:hidden')}
          >
            <MealFilters
              plan={plan}
              tags={tags}
              exclude={exclude}
              allTags={allTags}
              schedule={
                <ScheduleFields
                  slots={plan.slots}
                  start={start}
                  days={days}
                  now={now}
                  onChange={update}
                />
              }
              onChange={update}
            />
          </div>

          <div className='flex flex-col gap-2'>
            <Button
              ref={pickButton}
              variant={picks.length > 0 ? 'secondary' : 'primary'}
              size='lg'
              icon={Shuffle}
              disabled={candidates.length === 0}
              onClick={() => pick(candidates)}
              className='w-full'
            >
              {picks.length > 0 ? 'Pick again' : 'Pick meals'}
            </Button>
            <p
              className='text-center text-sm text-text-secondary'
              aria-live='polite'
            >
              {matchSummary(candidates.length, recipes.length, filtered)}
            </p>
          </div>
        </section>

        <section
          aria-labelledby={headingId}
          className='flex min-w-0 flex-1 flex-col gap-4'
        >
          <div>
            <h2 id={headingId} className='font-display text-2xl sm:text-3xl'>
              Your meals
            </h2>
            <p className='mt-0.5 text-text-secondary'>
              {range ?? 'Nothing picked yet'}
            </p>
          </div>

          {picks.length === 0 && (
            <p className='rounded-3xl border border-dashed border-border-dark px-6 py-12 text-center text-text-secondary'>
              Pick meals and they show up here, ready to swap or move before you
              add them to your plan.
            </p>
          )}

          {picks.length > 0 && (
            // Rows are keyed by place, so swapping a meal keeps focus on its row
            <ol ref={list} className='flex flex-col gap-3'>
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
                />
              ))}
            </ol>
          )}
          {ranOut && (
            <p className='text-sm text-text-secondary'>
              {filtered
                ? 'That’s every recipe that matches. Loosen the tag filters or add recipes to fill the rest.'
                : 'That’s every recipe you have. Add more to fill the rest.'}
            </p>
          )}
          {saveError && <Alert tone='error'>{saveError}</Alert>}
        </section>
      </div>

      {picks.length > 0 && (
        <div
          role='region'
          aria-label='Picked meals'
          className='fixed inset-x-0 bottom-0 z-30 border-t border-border-light bg-appbar/95 backdrop-blur-sm'
        >
          <div className='mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8'>
            {/* Phones show the count and dates above, under Your meals */}
            <p aria-live='polite' className='flex flex-col max-sm:sr-only'>
              <span className='font-semibold'>{`${mealCount(picks.length)} picked`}</span>
              <span className='text-sm text-text-secondary'>{range}</span>
            </p>
            <div className='flex flex-1 gap-2 sm:flex-none'>
              <Button
                variant='secondary'
                size='lg'
                disabled={saving}
                onClick={clearPicks}
              >
                Clear
              </Button>
              <Button
                size='lg'
                icon={CalendarCheck}
                loading={saving}
                onClick={addToPlan}
                className='flex-1 sm:flex-none'
              >
                {`Add ${mealCount(picks.length)} to plan`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
