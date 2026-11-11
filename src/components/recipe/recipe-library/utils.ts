import { canEdit } from '../utils/recipe-access'
import { siteOf } from '../utils/source-site'
import {
  compareMealTimes,
  dayLabel,
  daysBetween,
  dayName,
  isMealOver,
  toDateKey,
} from '@/utils/meal-schedule'
import { addTags, relabel } from '@/utils/tags'
import type { DraftSummary } from './types'
import type { AddLabelsData, RelabelData } from '@/schemas/recipe-schema'
import type { PlannedMeal, RecipeSummary } from '@/schemas/types'
import type { MealTime } from '@/utils/types'

function matches(recipe: RecipeSummary, query: string) {
  return (
    recipe.title.toLowerCase().includes(query) ||
    recipe.tags.some(tag => tag.includes(query))
  )
}

/**
 * The recipes to show: those with the chosen tag, if there is one, that
 * match what's searched for, already trimmed and in lower case.
 */
export function filterRecipes(
  recipes: RecipeSummary[],
  tag: string | undefined,
  searched: string,
) {
  return recipes.filter(
    recipe =>
      (!tag || recipe.tags.includes(tag)) &&
      (!searched || matches(recipe, searched)),
  )
}

const recipesPhrase = (count: number) =>
  `${count} ${count === 1 ? 'recipe' : 'recipes'}`

/**
 * How many recipes there are, such as "7 recipes", or how many show once
 * they're filtered, such as "3 of 7 recipes, tagged dinner".
 */
export function countPhrase(
  shown: number,
  total: number,
  tag: string | undefined,
  searched: string,
) {
  if (!tag && !searched) return recipesPhrase(total)
  const tagged = tag ? `, tagged ${tag}` : ''
  return `${shown} of ${recipesPhrase(total)}${tagged}`
}

/** What changing labels did, such as "Changed 12 recipes." */
export const changedPhrase = (changed: number) =>
  changed === 0 ? 'No recipes changed.' : `Changed ${recipesPhrase(changed)}.`

/**
 * The tag to filter by once the recipes change: the one chosen, or none, for
 * All, when no recipe has it any more.
 */
export const filterLeft = (
  tag: string | undefined,
  recipes: RecipeSummary[],
) =>
  tag && recipes.some(recipe => recipe.tags.includes(tag)) ? tag : undefined

/**
 * The recipes once labels changed as the server changes them: those the
 * person can edit, and not the others.
 */
export const relabelEditable = (
  recipes: RecipeSummary[],
  { from, to }: RelabelData,
) =>
  recipes.map(recipe =>
    canEdit(recipe)
      ? { ...recipe, tags: relabel(recipe.tags, from, to) }
      : recipe,
  )

/**
 * The recipes once labels are added as the server adds them: to those
 * picked that the person can edit, and not the others.
 */
export const addToEditable = (
  recipes: RecipeSummary[],
  { recipeIds, add }: AddLabelsData,
) =>
  recipes.map(recipe =>
    canEdit(recipe) && recipeIds.includes(recipe.id)
      ? { ...recipe, tags: addTags(recipe.tags, add) }
      : recipe,
  )

/** What adding labels did, such as "Added labels to 5 recipes." */
export const addedPhrase = (changed: number) =>
  changed === 0
    ? 'No recipes changed.'
    : `Added labels to ${recipesPhrase(changed)}.`

/** The ids of the recipes picked that the person can edit, in order. */
export const pickedIds = (
  recipes: RecipeSummary[],
  picked: ReadonlySet<number>,
) =>
  recipes
    .filter(recipe => picked.has(recipe.id) && canEdit(recipe))
    .map(recipe => recipe.id)

/** The ids of the recipes the person can edit, which they can pick. */
export const editableIds = (recipes: RecipeSummary[]) =>
  recipes.filter(recipe => canEdit(recipe)).map(recipe => recipe.id)

/**
 * How many recipes are selected, such as "5 selected", and how many of them
 * the search or tag filter leaves out, such as "5 selected, 2 not shown".
 */
export function selectedPhrase(count: number, hidden: number) {
  if (count === 0) return 'None selected'
  return hidden > 0
    ? `${count} selected, ${hidden} not shown`
    : `${count} selected`
}

/** The labels of `from` that some of the recipes still have. */
export const labelsKept = (from: string[], recipes: RecipeSummary[]) =>
  from.filter(label => recipes.some(recipe => recipe.tags.includes(label)))

export const titleOf = (draft: Pick<DraftSummary, 'title'>) =>
  draft.title.trim() || 'Untitled recipe'

/**
 * Where a draft came from and what it's missing, such as
 * "pies.example.com · We couldn’t find the steps on this page.", or nothing.
 */
export function draftNote(
  draft: Pick<DraftSummary, 'sourceName' | 'sourceUrl' | 'warnings'>,
) {
  const from = draft.sourceName || siteOf(draft.sourceUrl)
  return [from, draft.warnings[0]].filter(Boolean).join(' · ')
}

// Such as "tonight", "tomorrow", "Wednesday", or "Sat, Oct 24" a week or
// more away, when a weekday alone would be unclear
function when({ date, slot }: MealTime, now: Date) {
  const days = daysBetween(toDateKey(now), date)
  if (days === 0) return slot === 'dinner' ? 'tonight' : 'today'
  if (days === 1) return 'tomorrow'
  if (days < 7) return dayName(date, now)
  return dayLabel(date, now)
}

/**
 * Each planned recipe's status line, such as "On your plan tomorrow", by
 * recipe id, from the next meal it's planned for. Recipes that aren't
 * coming up have none.
 */
export function recipeStatuses(
  meals: PlannedMeal[],
  now: Date,
): Map<number, string> {
  const next = new Map<number, MealTime>()
  for (const meal of meals) {
    if (isMealOver(meal, now)) continue
    const soonest = next.get(meal.recipeId)
    if (!soonest || compareMealTimes(meal, soonest) < 0) {
      next.set(meal.recipeId, meal)
    }
  }
  return new Map(
    [...next].map(([id, time]) => [id, `On your plan ${when(time, now)}`]),
  )
}
