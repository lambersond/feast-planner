import { z } from 'zod'
import { relabelChoices } from './relabel-choices'
import { MAX_MEALS, PANTRY_STRENGTHS } from '@/constants'
import {
  dateKeySchema,
  mealAssignmentSchema,
  mealSlotSchema,
} from '@/schemas/meal-plan-schema'
import { isMealOver, openMealTimes, toDateKey } from '@/utils/meal-schedule'
import type { RelabelData } from '@/schemas/recipe-schema'
import type { MealTime } from '@/utils/types'

// Each setting falls back on its own, so a plan saved by an older version
// keeps what it still can
const storedPlanSchema = z.object({
  count: z.number().int().min(1).max(MAX_MEALS).catch(7),
  tags: z.array(z.string()).catch([]),
  match: z.enum(['any', 'all']).catch('any'),
  exclude: z.array(z.string()).catch([]),
  slots: z.array(mealSlotSchema).min(1).catch(['dinner']),
  // No first day, or one that doesn't parse, means today
  start: z
    .unknown()
    .optional()
    .transform(value => {
      const parsed = dateKeySchema.safeParse(value)
      return parsed.success ? parsed.data : undefined
    }),
  // How much the pantry counts in picking; a plan saved before there was a
  // slider has none, or one of the old choices, which means some
  pantry: z.enum(PANTRY_STRENGTHS).catch('some'),
  picks: z.array(mealAssignmentSchema).catch([]),
})

export type MealPlan = z.infer<typeof storedPlanSchema>

const NEW_PLAN = storedPlanSchema.parse({})

const KEY_PREFIX = 'feast-planner:meal-plan:'

export function storageKey(userId?: number) {
  return `${KEY_PREFIX}${userId ?? 'guest'}`
}

// Picks whose meal is over by the time the planner opens, such as ones from
// an earlier day, move to the next open meal of the same kind. The rest keep
// the times they have.
function freshen(
  plan: MealPlan,
  now: Date,
  taken: readonly MealTime[],
): MealPlan {
  if (!plan.picks.some(pick => isMealOver(pick, now))) return plan

  const busy = [...taken, ...plan.picks.filter(pick => !isMealOver(pick, now))]
  const picks: MealPlan['picks'] = []
  for (const pick of plan.picks) {
    if (isMealOver(pick, now)) {
      const [time] = openMealTimes(1, {
        start: toDateKey(now),
        slots: [pick.slot],
        taken: busy,
        now,
      })
      busy.push(time)
      picks.push({ ...pick, ...time })
    } else {
      picks.push(pick)
    }
  }
  return { ...plan, picks }
}

// Plans storage refused to save, such as in private browsing, kept for this
// visit instead
const unsaved = new Map<string, MealPlan>()

// Storage can be unavailable or hold something stale, so both fall back
// quietly
function readPlan(key: string): MealPlan {
  const kept = unsaved.get(key)
  if (kept) return kept
  try {
    const parsed = storedPlanSchema.safeParse(
      JSON.parse(localStorage.getItem(key) ?? '{}'),
    )
    if (parsed.success) return parsed.data
  } catch {
    // start a new plan
  }
  return NEW_PLAN
}

function writePlan(key: string, plan: MealPlan) {
  try {
    localStorage.setItem(key, JSON.stringify(plan))
    unsaved.delete(key)
  } catch {
    unsaved.set(key, plan)
  }
}

// The plans live in storage, and are written as soon as they change, so a
// change made as the planner closes isn't lost. Each is read once while the
// planner is open, so every render sees the same object.
const plans = new Map<string, MealPlan>()
const listeners = new Set<VoidFunction>()

export function subscribe(listener: VoidFunction) {
  // Another tab changed a plan
  const onStorage = (event: StorageEvent) => {
    if (!event.key?.startsWith(KEY_PREFIX)) return
    plans.delete(event.key)
    listener()
  }
  listeners.add(listener)
  globalThis.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    globalThis.removeEventListener('storage', onStorage)
    // Read afresh the next time the planner opens
    if (listeners.size === 0) plans.clear()
  }
}

/** The plan as the planner opens it, with picks that are over moved on. */
export function getPlan(key: string, taken: readonly MealTime[] = []) {
  let plan = plans.get(key)
  if (!plan) {
    plan = freshen(readPlan(key), new Date(), taken)
    plans.set(key, plan)
  }
  return plan
}

export function setPlan(key: string, plan: MealPlan) {
  plans.set(key, plan)
  writePlan(key, plan)
  for (const listener of listeners) listener()
}

/**
 * Changes the tags a plan chose and skipped as the recipes' labels in `from`
 * were changed to `to`, or removed without one, so the planner's choices on
 * this device follow. Those `kept`, which recipes the person can't edit
 * still have, stay. A plan without them is left as it is.
 */
export function relabelPlan(key: string, change: RelabelData, kept: string[]) {
  const plan = plans.get(key) ?? readPlan(key)
  const lists = relabelChoices(plan, change, kept)
  if (lists.tags === plan.tags && lists.exclude === plan.exclude) return
  // The planner's copy is kept only while it's open; it reads storage again
  // when it next opens
  const next = { ...plan, ...lists }
  if (plans.has(key)) plans.set(key, next)
  writePlan(key, next)
  for (const listener of listeners) listener()
}

export const serverPlan = () => NEW_PLAN
