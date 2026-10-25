import { useId, useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import {
  Alert,
  Button,
  CircularLoader,
  Modal,
  ModalFooter,
  Select,
} from '@/components/common'
import { usePlanScope } from '@/components/plan-scope'
import { MEAL_SLOTS, type MealSlot } from '@/constants'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import {
  useMealPlanApis,
  useMealTimesTaken,
  usePlannedMealsScope,
  usePlannedMealsStatus,
  useUpcomingMeals,
} from '@/hooks/use-planned-meals'
import { useVariety } from '@/hooks/use-variety'
import { MealPlanError } from '@/utils/meal-plan-api'
import {
  dayLabel,
  daysBetween,
  daysFrom,
  type MealTime,
  openMealTimes,
  SLOT_LABELS,
  toDateKey,
} from '@/utils/meal-schedule'
import type { AddToPlanProps } from './types'

// How far ahead a recipe can be planned, as in the planner
const DAYS_AHEAD = 28

const listOf = (titles: string[]) =>
  new Intl.ListFormat('en-US', { type: 'conjunction' }).format(titles)

// Whether the API said what to do, such as sign in again
const saysWhy = (error: unknown): error is MealPlanError =>
  error instanceof MealPlanError &&
  (error.status === 401 || error.status === 404)

// The meal of the day a recipe's tags suggest, such as breakfast, or dinner
function slotFor(tags: string[]): MealSlot {
  const own = new Set(tags.map(tag => tag.toLowerCase()))
  return MEAL_SLOTS.find(slot => own.has(slot)) ?? 'dinner'
}

/**
 * Plans a recipe for a day and meal, on the plan chosen on this device. It
 * starts on the next meal with nothing planned, and says what else is
 * planned for the meal chosen, which the recipe joins, and in a household,
 * which plan it's adding to.
 */
export function AddToPlanModal({
  open = true,
  recipe,
  onAdded,
}: Readonly<AddToPlanProps>) {
  const { closeModal } = useModals()
  const planStatus = usePlannedMealsStatus()
  const plan = usePlanScope()
  // The plan whose meals it compares with, which it adds to
  const addingTo = usePlannedMealsScope() ?? plan.scope
  const upcoming = useUpcomingMeals()
  const taken = useMealTimesTaken()
  const { planMeals } = useMealPlanApis()
  const { repeatNote } = useVariety()
  const now = useNow()
  const [chosen, setChosen] = useState<MealTime>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const id = useId()

  const onClose = () => {
    closeModal('AddToPlanModal')
  }

  const today = toDateKey(now)
  const slot = slotFor(recipe.tags)
  // Until another is chosen, the next open meal of the kind it suits
  const [firstOpen = { date: today, slot }] = openMealTimes(1, {
    start: today,
    slots: [slot],
    taken,
    now,
  })
  const time = chosen ?? firstOpen
  const days = daysFrom(
    today,
    Math.max(DAYS_AHEAD, daysBetween(today, time.date) + 1),
  )

  const sharing = upcoming.filter(
    meal => meal.date === time.date && meal.slot === time.slot,
  )
  const already = sharing.some(meal => meal.recipe.id === recipe.id)
  const others = sharing
    .filter(meal => meal.recipe.id !== recipe.id)
    .map(meal => meal.recipe.title)
  const note = already ? undefined : repeatNote(recipe.id)

  const move = (change: Partial<MealTime>) => {
    setError(undefined)
    setChosen({ ...time, ...change })
  }

  const add = async () => {
    setError(undefined)
    setSaving(true)
    try {
      await planMeals([{ recipeId: recipe.id, ...time }])
      onAdded?.(time)
      onClose()
    } catch (error_) {
      setError(
        saysWhy(error_)
          ? error_.message
          : 'It couldn’t be added to your plan. Try again.',
      )
      setSaving(false)
    }
  }

  // Waits for the plan, so it doesn't start on a meal that's planned
  const loading = planStatus === 'idle' || planStatus === 'loading'

  return (
    <Modal
      title='Add to plan'
      subtitle={
        <div className='text-sm text-text-secondary'>
          <p>{recipe.title}</p>
          {plan.showSwitch && (
            <p>
              {addingTo === 'household'
                ? 'Adding to the household’s plan'
                : 'Adding to your plan'}
            </p>
          )}
        </div>
      }
      isOpen={open}
      onClose={onClose}
    >
      {loading ? (
        <div className='py-16'>
          <CircularLoader label='Loading your meal plan' />
        </div>
      ) : (
        <div className='flex flex-col gap-4'>
          <div className='flex flex-wrap gap-3'>
            <Select
              name={`${id}-day`}
              label='Day'
              value={time.date}
              onChange={event => move({ date: event.target.value })}
              containerClassName='min-w-0 flex-1'
            >
              {days.map(day => (
                <option key={day} value={day}>
                  {dayLabel(day, now)}
                </option>
              ))}
            </Select>
            <Select
              name={`${id}-slot`}
              label='Meal'
              value={time.slot}
              onChange={event => move({ slot: event.target.value as MealSlot })}
              containerClassName='w-36'
            >
              {MEAL_SLOTS.map(meal => (
                <option key={meal} value={meal}>
                  {SLOT_LABELS[meal]}
                </option>
              ))}
            </Select>
          </div>

          <div className='flex flex-col gap-1 text-sm text-text-secondary'>
            <p aria-live='polite'>
              {already && 'It’s planned for this meal already.'}
              {!already &&
                (others.length > 0
                  ? `It joins ${listOf(others)} for this meal.`
                  : 'Nothing else is planned for this meal yet.')}
            </p>
            {note && <p>{note}</p>}
          </div>

          {planStatus === 'error' && (
            <Alert tone='warning'>
              Your meal plan couldn’t be loaded, so what’s planned isn’t shown.
            </Alert>
          )}
          {error && <Alert tone='error'>{error}</Alert>}

          <ModalFooter>
            <Button variant='secondary' disabled={saving} onClick={onClose}>
              Cancel
            </Button>
            <Button
              icon={CalendarPlus}
              loading={saving}
              disabled={already}
              onClick={add}
            >
              Add to plan
            </Button>
          </ModalFooter>
        </div>
      )}
    </Modal>
  )
}
