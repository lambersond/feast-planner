import { useState } from 'react'
import { planFailure } from '../utils'
import {
  canMoveTo,
  firstMoveTarget,
  moveDays,
  moveSlots,
  moveTargetOn,
} from './utils'
import { useNow } from '@/hooks/use-now'
import type { MoveDishProps } from './types'
import type { MealTime } from '@/utils/types'

/**
 * Where to move the dish, from the meals still to come, and moving it
 * there. It starts on the next meal of its kind, until `change` chooses
 * another; a meal chosen that's over since starts it there again. Once it's
 * moved, `onMoved` is called with the meal it moved to.
 */
export function useMoveDish(
  dish: MoveDishProps['dish'],
  onMove: MoveDishProps['onMove'],
  onMoved: MoveDishProps['onMoved'],
) {
  const now = useNow()
  const [chosen, setChosen] = useState<MealTime>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  const time =
    chosen && canMoveTo(chosen, dish, now) ? chosen : firstMoveTarget(dish, now)

  const change = (next: Partial<MealTime>) => {
    setError(undefined)
    setChosen(moveTargetOn({ ...time, ...next }, dish, now))
  }

  const move = async () => {
    setError(undefined)
    setSaving(true)
    try {
      await onMove(time)
      onMoved(time)
    } catch (error_) {
      setError(planFailure(error_, 'It couldn’t be moved. Try again.'))
      setSaving(false)
    }
  }

  return {
    time,
    days: moveDays(dish, time, now),
    slots: moveSlots(time.date, dish, now),
    change,
    saving,
    error,
    move,
  }
}
