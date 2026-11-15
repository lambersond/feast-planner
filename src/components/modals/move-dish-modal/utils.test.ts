import {
  canMoveTo,
  firstMoveTarget,
  moveDays,
  moveSlots,
  moveTargetOn,
  plannedLine,
} from './utils'
import { addDays } from '@/utils/meal-schedule'
import type { MealTime } from '@/utils/types'

// Wednesday, October 14, 2026 at noon: breakfast is over, lunch isn't
const NOON = new Date(2026, 9, 14, 12)
// The same day at ten at night, once dinner's over too
const LATE = new Date(2026, 9, 14, 22)
const TODAY = '2026-10-14'

const meal = (date: string, slot: MealTime['slot']): MealTime => ({
  date,
  slot,
})
// A missed dinner, Tuesday's; one still to come, Thursday's; and today's lunch
const MISSED = meal('2026-10-13', 'dinner')
const THURSDAY = meal('2026-10-15', 'dinner')
const LUNCH = meal(TODAY, 'lunch')

describe('components/modals/move-dish-modal/utils', () => {
  it.each([
    ['a meal still to come', meal('2026-10-16', 'lunch'), true],
    ['tonight’s dinner', meal(TODAY, 'dinner'), true],
    ['today’s breakfast, which is over', meal(TODAY, 'breakfast'), false],
    ['a day gone', meal('2026-10-12', 'dinner'), false],
    ['its own meal', THURSDAY, false],
  ])('moves a dish to %s: %s', (_, to, can) => {
    expect(canMoveTo(to, THURSDAY, NOON)).toBe(can)
  })

  it.each([
    ['today, its breakfast over', TODAY, MISSED, ['lunch', 'dinner']],
    ['today, leaving out its own', TODAY, LUNCH, ['dinner']],
    ['a day to come', '2026-10-15', MISSED, ['breakfast', 'lunch', 'dinner']],
    ['its own day', '2026-10-15', THURSDAY, ['breakfast', 'lunch']],
  ])('offers the meals of %s', (_, date, from, slots) => {
    expect(moveSlots(date, from, NOON)).toEqual(slots)
  })

  describe('moveDays', () => {
    it('offers four weeks from today', () => {
      const days = moveDays(MISSED, THURSDAY, NOON)

      expect(days).toHaveLength(28)
      expect(days[0]).toBe(TODAY)
      expect(days.at(-1)).toBe(addDays(TODAY, 27))
    })

    it('leaves out today once its meals are over', () => {
      expect(moveDays(MISSED, THURSDAY, LATE)[0]).toBe('2026-10-15')
    })

    it('leaves out today when only the dish’s own meal is left of it', () => {
      const tonight = meal(TODAY, 'dinner')
      const sixPm = new Date(2026, 9, 14, 18)

      expect(moveDays(tonight, THURSDAY, sixPm)[0]).toBe('2026-10-15')
    })

    it('reaches as far as a dish planned further out, or the day chosen', () => {
      const far = meal(addDays(TODAY, 40), 'dinner')

      expect(moveDays(far, THURSDAY, NOON).at(-1)).toBe(far.date)
      expect(moveDays(MISSED, far, NOON).at(-1)).toBe(far.date)
    })
  })

  it.each([
    ['a missed dinner, to tonight’s', MISSED, NOON, meal(TODAY, 'dinner')],
    [
      'a missed dinner, to tomorrow’s once tonight’s is over',
      MISSED,
      LATE,
      meal('2026-10-15', 'dinner'),
    ],
    [
      'a dinner still to come, to the next day’s',
      THURSDAY,
      NOON,
      meal('2026-10-16', 'dinner'),
    ],
    ['today’s lunch, to tomorrow’s', LUNCH, NOON, meal('2026-10-15', 'lunch')],
    [
      'a missed breakfast, to tomorrow’s, today’s being over',
      meal('2026-10-12', 'breakfast'),
      NOON,
      meal('2026-10-15', 'breakfast'),
    ],
  ])('starts %s', (_, from, now, to) => {
    expect(firstMoveTarget(from, now)).toEqual(to)
  })

  it.each([
    [
      'keeps a meal it can move to',
      meal('2026-10-16', 'breakfast'),
      'breakfast',
    ],
    ['moves on from one that’s over', meal(TODAY, 'breakfast'), 'lunch'],
    ['moves on from its own', meal('2026-10-15', 'dinner'), 'breakfast'],
  ])('%s as the day changes', (_, time, slot) => {
    expect(moveTargetOn(time, THURSDAY, NOON)).toEqual({ ...time, slot })
  })

  it.each([
    ['one missed', MISSED, 'Missed: yesterday’s dinner'],
    ['one to come', THURSDAY, 'Planned for dinner tomorrow'],
    ['today’s, still to come', LUNCH, 'Planned for lunch today'],
  ])('says when the dish was planned for: %s', (_, from, line) => {
    expect(plannedLine(from, NOON)).toBe(line)
  })
})
