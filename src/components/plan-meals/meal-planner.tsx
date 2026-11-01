import { useId, useMemo } from 'react'
import clsx from 'clsx'
import { Shuffle } from 'lucide-react'
import { MealRow } from './meal-row'
import { PicksBar } from './picks-bar'
import { PlannerSettings } from './planner-settings'
import { useAddPicks } from './use-add-picks'
import { useMealPlan } from './use-meal-plan'
import { usePickFocus } from './use-pick-focus'
import { dateRange, matchSummary } from './utils/phrases'
import { pickRoom, plannerDays, sharedWith } from './utils/picks'
import { tagsInUse } from './utils/tags'
import { Alert, Button } from '@/components/common'
import { useNow } from '@/hooks/use-now'
import { useUpcomingMeals } from '@/hooks/use-planned-meals'
import { useRecipes } from '@/hooks/use-recipes'
import { useVariety } from '@/hooks/use-variety'
import { toDateKey } from '@/utils/meal-schedule'
import { matchingRecipes, tagsByUse } from '@/utils/pick-meals'

/**
 * Picks meals from the user's recipes, optionally by tag, and schedules them
 * for meals of upcoming days, ready to add to the plan. Shown once the
 * recipes and the plan have loaded.
 *
 * The settings sit beside the picks on large screens. On phones they fold
 * into a summary, and a bar at the bottom of the screen adds the picks.
 */
export function MealPlanner() {
  const recipes = useRecipes()
  const upcoming = useUpcomingMeals()
  const { repeatNote } = useVariety()
  const now = useNow()
  const allTags = useMemo(() => tagsByUse(recipes), [recipes])
  const { plan, start, picks, update, pick, swap, remove, move, clear } =
    useMealPlan()
  const { saving, saveError, addToPlan } = useAddPicks(picks, clear)
  const { pickButton, list, removePick, clearPicks } = usePickFocus(
    remove,
    clear,
  )
  const headingId = useId()

  const { tags, exclude } = tagsInUse(plan, allTags)
  const filtered = tags.length + exclude.length > 0
  const candidates = matchingRecipes(recipes, {
    tags,
    match: plan.match,
    exclude,
  })
  const { canSwap, ranOut } = pickRoom(picks, candidates, plan.count)
  const days = plannerDays(toDateKey(now), start, picks)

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
        <PlannerSettings
          plan={plan}
          tags={tags}
          exclude={exclude}
          allTags={allTags}
          start={start}
          days={days}
          now={now}
          onChange={update}
        >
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
        </PlannerSettings>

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
                  sharedWith={sharedWith(index, picks, upcoming)}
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
        <PicksBar
          count={picks.length}
          range={range}
          saving={saving}
          onClear={clearPicks}
          onAdd={addToPlan}
        />
      )}
    </>
  )
}
