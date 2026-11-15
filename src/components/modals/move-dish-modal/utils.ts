import { MEAL_SLOTS } from '@/constants'
import {
  isMealOver,
  mealName,
  mealPhrase,
  openMealTimes,
  planningDays,
  toDateKey,
} from '@/utils/meal-schedule'
import type { MealTime } from '@/utils/types'

/** Whether a dish of the meal `from` can move to `to`: still to come, and another. */
export const canMoveTo = (to: MealTime, from: MealTime, now: Date) =>
  !isMealOver(to, now) && (to.date !== from.date || to.slot !== from.slot)

/** The meals of a day a dish of the meal `from` can move to, breakfast first. */
export const moveSlots = (date: string, from: MealTime, now: Date) =>
  MEAL_SLOTS.filter(slot => canMoveTo({ date, slot }, from, now))

/**
 * The days a dish of the meal `from` can move to: from today, four weeks of
 * them, or as far as its own day or the one chosen when that's later, as
 * planning offers, leaving out days with no meal it can move to, as today's
 * once they're over.
 */
export function moveDays(from: MealTime, chosen: MealTime, now: Date) {
  const furthest = chosen.date > from.date ? chosen : from
  return planningDays(toDateKey(now), furthest.date).filter(
    date => moveSlots(date, from, now).length > 0,
  )
}

/**
 * Where a dish of the meal `from` moves unless another is chosen: the next
 * meal of its kind still to come that isn't its own, as a missed dinner to
 * tonight's, or tomorrow's once tonight's is over, and Thursday's dinner to
 * Friday's. Each day has one, and only today's can be over, so there's
 * always one.
 */
export function firstMoveTarget(from: MealTime, now: Date): MealTime {
  const [next] = openMealTimes(1, {
    start: from.date,
    slots: [from.slot],
    taken: [from],
    now,
  })
  return next
}

/**
 * The meal chosen once the day or the meal changes to `time`: it, when a
 * dish of the meal `from` can move there, or else the first of that day's
 * it can, as on a day whose breakfast is over.
 */
export function moveTargetOn(time: MealTime, from: MealTime, now: Date) {
  if (canMoveTo(time, from, now)) return time
  const [slot = time.slot] = moveSlots(time.date, from, now)
  return { date: time.date, slot }
}

/**
 * What a dish's meal was: "Planned for dinner on Thursday", or once it's
 * over and it wasn't cooked, "Missed: Tuesday’s dinner".
 */
export const plannedLine = (from: MealTime, now: Date) =>
  isMealOver(from, now)
    ? `Missed: ${mealName(from, now)}`
    : `Planned for ${mealPhrase(from, now)}`
