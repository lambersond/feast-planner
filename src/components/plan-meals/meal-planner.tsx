import { useId, useMemo } from 'react'
import clsx from 'clsx'
import { MealRow } from './meal-row'
import { PickPanel } from './pick-panel'
import { PicksBar } from './picks-bar'
import { PlannerSettings } from './planner-settings'
import { useAddPicks } from './use-add-picks'
import { useMealPlan } from './use-meal-plan'
import { usePantryFilter } from './use-pantry-filter'
import { usePickFocus } from './use-pick-focus'
import { canPickRest, pantryLine } from './utils/pantry'
import { dateRange, matchSummary, ranOutPhrase } from './utils/phrases'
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
 * Picks meals from the user's recipes, optionally by tag and by what's in
 * the pantry, and schedules them for meals of upcoming days, ready to add
 * to the plan. Shown once the recipes and the plan have loaded.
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
  const { plan, start, picks, update, pick, fill, swap, remove, move, clear } =
    useMealPlan()
  const { saving, saveError, addToPlan } = useAddPicks(picks, clear)
  const { pickButton, list, removePick, clearPicks, fillPicks } = usePickFocus(
    remove,
    clear,
    fill,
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
  // The pantry choice narrows the matches, and until they're counted
  // there's nothing to pick or swap from, and `waiting` says why
  const pantry = usePantryFilter(plan.pantry, matches, today)
  const { candidates } = pantry
  const waiting = pantryLine(pantry.status)
  const line =
    waiting ??
    matchSummary(candidates.length, recipes.length, {
      tagged,
      pantry: plan.pantry,
    })
  const { canSwap, ranOut } = pickRoom(picks, candidates, plan.count)
  // Once a pantry choice runs out, the rest can come from the other recipes
  // with the tags
  const pickRest = canPickRest(pantry.status, ranOut, picks, matches)
  const days = plannerDays(today, start, picks)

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
          <PickPanel
            buttonRef={pickButton}
            again={picks.length > 0}
            disabled={candidates.length === 0}
            line={line}
            notes={pantry.notes}
            onPick={() => pick(candidates)}
            onRetry={pantry.status === 'not-checked' ? pantry.retry : undefined}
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
            {/* Why every Swap waits; the line under picking says it aloud */}
            {picks.length > 0 && waiting && (
              <p className='mt-1 text-sm text-text-secondary'>{waiting}</p>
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
                  canSwap={canSwap}
                  onSwap={() => swap(index, candidates)}
                  onRemove={() => removePick(index)}
                  onMove={time => move(index, time)}
                />
              ))}
            </ol>
          )}
          {/* Not while the pantry's checked, when nothing's to pick from */}
          {ranOut && !waiting && (
            <p className='text-sm text-text-secondary'>
              {ranOutPhrase(tagged, plan.pantry, pickRest)}
            </p>
          )}
          {pickRest && (
            <Button
              variant='secondary'
              onClick={() => fillPicks(matches)}
              className='self-start'
            >
              Pick the rest from your other recipes
            </Button>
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
