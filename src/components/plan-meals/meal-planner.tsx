import { useId, useMemo } from 'react'
import clsx from 'clsx'
import { MealRow } from './meal-row'
import { PickPanel } from './pick-panel'
import { PicksBar } from './picks-bar'
import { PlannerSettings } from './planner-settings'
import { useAddPicks } from './use-add-picks'
import { useMealPlan } from './use-meal-plan'
import { usePantryStrength } from './use-pantry-strength'
import { usePickFocus } from './use-pick-focus'
import { pantryLine } from './utils/pantry'
import { dateRange, matchSummary, ranOutPhrase } from './utils/phrases'
import { pickRoom, plannerDays, sharedWith } from './utils/picks'
import { tagsInUse } from './utils/tags'
import { Alert } from '@/components/common'
import { CHECKING_PANTRY } from '@/components/pantry-suggestions/constants'
import { useNow } from '@/hooks/use-now'
import { useUpcomingMeals } from '@/hooks/use-planned-meals'
import { useRecipes } from '@/hooks/use-recipes'
import { useVariety } from '@/hooks/use-variety'
import { toDateKey } from '@/utils/meal-schedule'
import { matchingRecipes, tagsByUse } from '@/utils/pick-meals'

/**
 * Picks meals from the user's recipes, optionally by tag, favoring those
 * using what's in the pantry as much as asked, and schedules them for meals
 * of upcoming days, ready to add to the plan. Shown once the recipes and
 * the plan have loaded.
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
  const today = toDateKey(now)

  const { tags, exclude } = tagsInUse(plan, allTags)
  const tagged = tags.length + exclude.length > 0
  const matches = matchingRecipes(recipes, {
    tags,
    match: plan.match,
    exclude,
  })
  // While the pantry's checked, picking and swapping wait, so the stop
  // chosen is never quietly ignored; when it can't be, they go on without it
  const pantry = usePantryStrength(plan.pantry, today)
  const waiting = pantry.status === 'checking'
  const pantrySaid = pantryLine(pantry.status)
  const line = waiting
    ? CHECKING_PANTRY
    : matchSummary(matches.length, recipes.length, tagged)
  const { canSwap, ranOut } = pickRoom(picks, matches, plan.count)
  const days = plannerDays(today, start, picks)
  // The settings as they apply: an empty pantry counts not at all, whatever
  // stop is chosen, which stays chosen for when it has something
  const settings = { ...plan, pantry: pantry.stop }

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
          plan={settings}
          pantryEmpty={pantry.status === 'empty'}
          tags={tags}
          exclude={exclude}
          allTags={allTags}
          start={start}
          days={days}
          now={now}
          onChange={update}
        >
          <PickPanel
            buttonRef={pickButton}
            again={picks.length > 0}
            disabled={waiting || matches.length === 0}
            line={line}
            notes={pantry.notes}
            onPick={() => pick(matches, pantry.weigh)}
            onRetry={pantry.retry}
          />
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
            {/* Why every Swap waits, or why the picks may not use the
                pantry; the panel for picking says it too */}
            {picks.length > 0 && pantrySaid && (
              <p className='mt-1 text-sm text-text-secondary'>{pantrySaid}</p>
            )}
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
                  pantryNote={pantry.pickNotes.get(meal.recipe.id)}
                  note={repeatNote(meal.recipe.id)}
                  canSwap={canSwap && !waiting}
                  onSwap={() => swap(index, matches, pantry.weigh)}
                  onRemove={() => removePick(index)}
                  onMove={time => move(index, time)}
                />
              ))}
            </ol>
          )}
          {ranOut && (
            <p className='text-sm text-text-secondary'>
              {ranOutPhrase(tagged)}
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
