import 'server-only'
import { fromStoredDate, toStoredDate } from '../calendar-day'
import { sortNew } from './pantry'
import * as repository from './pantry-repository'
import { PANTRY_LIMITS as LIMITS } from '@/constants'
import { listKey } from '@/server/shopping-list'
import type { PantryFailure } from './types'
import type { PlanScope } from '../household/types'
import type { PantryAdded, PantryItem, PantryState } from '@/schemas/types'

/** The refusal for an add that would leave more than the pantry keeps. */
function full(room: number): PantryFailure {
  const message =
    room > 0
      ? `Your pantry has room for ${room} more. Add fewer, or take some out.`
      : `Your pantry is full (${LIMITS.kept} things). Take some out to add more.`
  return { error: 'PANTRY_FULL', message, room }
}

// The key is made from the name on every read, as the list makes its own,
// so the two pair however the word lists change
const toPantryItem = ({
  id,
  name,
  seenOn,
}: repository.PantryRow): PantryItem => ({
  id,
  name,
  key: listKey(name),
  seenOn: fromStoredDate(seenOn),
})

// From A to Z, as the pantry page lists it
const toState = (
  scope: PlanScope,
  rows: repository.PantryRow[],
): PantryState => ({
  items: rows
    .map(row => toPantryItem(row))
    .toSorted((a, b) =>
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
    ),
  scope: scope.name,
})

/** The pantry, from A to Z, each thing with the key the list would give it. */
export async function getPantry(scope: PlanScope): Promise<PantryState> {
  return toState(scope, await repository.findItems(scope))
}

/**
 * Adds things to the pantry, as the person named them, seen on the day
 * `seenOn`: today for the browser, as only it knows the time zone. Each is
 * tidied, and added once. One the pantry has already, by the list's key, is
 * marked seen that day instead. Adds nothing when the new ones would leave
 * more in the pantry than it keeps, and says how many more it has room for.
 */
export function addItems(
  scope: PlanScope,
  names: string[],
  seenOn: string,
): Promise<PantryAdded | PantryFailure> {
  return repository.changePantry(scope, async db => {
    const items = await repository.findItems(scope, db)
    const { add, already } = sortNew(names, items)
    const room = Math.max(0, LIMITS.kept - items.length)
    if (add.length > room) return full(room)

    const day = toStoredDate(seenOn)
    if (already.length > 0) {
      const ids = already.map(item => item.id)
      await repository.markSeen(scope, ids, day, db)
    }
    if (add.length > 0) await repository.addItems(scope, add, day, db)

    const saved = await repository.findItems(scope, db)
    return {
      ...toState(scope, saved),
      added: add,
      already: already.map(item => item.name),
    }
  })
}

/**
 * Takes something out of the pantry. False when it isn't in it. In turn with
 * adding, so an add can't say it's there while it's being taken out.
 */
export function removeItem(scope: PlanScope, id: number) {
  return repository.changePantry(scope, db =>
    repository.deleteItem(scope, id, db),
  )
}
