import { FAILED } from './constants'
import { mealCount, throughDay } from '@/utils/meal-schedule'
import type { ListHeading, ListItem, ListPart, ShownLists } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { Household, ShoppingListState } from '@/schemas/types'

/**
 * Whether the person's in a household, so its list shows with their own: as
 * its list says, or, when that couldn't be loaded, as their household does.
 */
export const isInHousehold = (lists: ShownLists, householdKnown: boolean) =>
  lists.household !== undefined ||
  (lists.failed === 'household' && householdKnown)

/**
 * The plan the household's list came back as, which is the person's own
 * when they're in none. Undefined when it couldn't be loaded.
 */
export function householdListScope(
  lists: ShownLists,
): PlanScopeName | undefined {
  if (lists.failed === 'household') return
  return lists.household ? 'household' : 'me'
}

// Meals are planned for it from today, or things are on it, checked or not
const hasSomething = ({ planned, list }: ShoppingListState) =>
  planned > 0 || (list?.items.length ?? 0) > 0

/**
 * The lists that show as one, the household's first: in a household, its
 * list, and the person's own when there's something planned for it or on
 * it, which shows only to them; out of one, their own.
 */
export function listParts(lists: ShownLists, inHousehold: boolean): ListPart[] {
  const parts: ListPart[] = []
  if (lists.household) {
    parts.push({ scope: 'household', own: false, state: lists.household })
  }
  if (lists.me && (!inHousehold || hasSomething(lists.me))) {
    parts.push({ scope: 'me', own: inHousehold, state: lists.me })
  }
  return parts
}

/** Everything on the lists, the household's first, each with its plan. */
export const partItems = (parts: ListPart[]): ListItem[] =>
  parts.flatMap(({ scope, own, state }) =>
    (state.list?.items ?? []).map(item => ({ ...item, scope, own })),
  )

/**
 * How many meals the lists are for, each counted as its list counts them,
 * and the last day they're for. Undefined when they're for none.
 */
export function plannedMeals(parts: ListPart[]) {
  let meals = 0
  let lastDay = ''
  for (const { state } of parts) {
    if (!state.list || state.list.meals === 0) continue
    meals += state.list.meals
    if (state.list.lastDay > lastDay) lastDay = state.list.lastDay
  }
  return meals > 0 ? { meals, lastDay } : undefined
}

/**
 * What the header says: in a household, whose lists show, "For The Testers
 * and you", or "For The Testers" while the person's own has nothing on it;
 * and the meals they're for together, through the last of them. Under
 * whose they are, that needn't say "For" again.
 */
export function listHeading(
  parts: ListPart[],
  household: Pick<Household, 'displayName'> | undefined,
  now: Date,
): ListHeading {
  const shared = parts.some(part => part.scope === 'household')
  const andYou = parts.some(part => part.own) ? ' and you' : ''
  const owner =
    household && shared ? `For ${household.displayName}${andYou}` : undefined
  const planned = plannedMeals(parts)
  const meals =
    planned &&
    `${owner ? '' : 'For '}${mealCount(planned.meals)} ${throughDay(planned.lastDay, now)}`
  return { owner, meals }
}

// Whose meal plan changed, to start what's said of it
function whoseChanged(changed: ListPart[]) {
  if (changed.length > 1) return 'The household’s meal plan and your own have'
  const [{ scope, own }] = changed
  if (scope === 'household') return 'The household’s meal plan has'
  return own ? 'Your own meal plan has' : 'Your meal plan has'
}

/**
 * Why the list could do with being made again, once meals were added to a
 * plan or taken off since its list was made, naming whose. Undefined while
 * neither has changed.
 */
export function plansChanged(parts: ListPart[]) {
  const changed = parts.filter(part => part.state.changed)
  if (changed.length === 0) return
  return `${whoseChanged(changed)} changed since this list was made. Updating it keeps the checks, except on things the new meals need.`
}

/**
 * The plans whose lists Update list makes again: each that's changed, or
 * has meals planned to make it from. One with neither, as a list of only
 * what was added, stays as it is.
 */
export const plansToMake = (parts: ListPart[]) =>
  parts
    .filter(({ state }) => state.changed || state.planned > 0)
    .map(part => part.scope)

/** What's said of a list that couldn't be loaded, while the other shows. */
export function listNotLoaded({ failed }: ShownLists, inHousehold: boolean) {
  if (failed === 'me') return FAILED.loadOwn
  // Out of a household, there's no list of its to miss
  if (failed === 'household' && inHousehold) return FAILED.loadHousehold
}
