import { useId } from 'react'
import { CalendarPlus } from 'lucide-react'
import { useAddToPlan } from './use-add-to-plan'
import { joinNote, mealCompany } from './utils'
import {
  Alert,
  Button,
  CircularLoader,
  Modal,
  ModalFooter,
  Select,
} from '@/components/common'
import { MEAL_SLOTS, type MealSlot } from '@/constants'
import { usePlanScope } from '@/hooks/plan-scope'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import {
  usePlannedMealsScope,
  usePlannedMealsStatus,
  useUpcomingMeals,
} from '@/hooks/use-planned-meals'
import { useVariety } from '@/hooks/use-variety'
import { dayLabel, SLOT_LABELS } from '@/utils/meal-schedule'
import type { AddToPlanProps } from './types'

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
  const { repeatNote } = useVariety()
  const now = useNow()
  const id = useId()

  const onClose = () => {
    closeModal('AddToPlanModal')
  }

  const { time, days, move, saving, error, add } = useAddToPlan(
    recipe,
    added => {
      onAdded?.(added)
      onClose()
    },
  )
  const { already, others } = mealCompany(upcoming, time, recipe.id)
  const note = already ? undefined : repeatNote(recipe.id)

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
            <p aria-live='polite'>{joinNote(already, others)}</p>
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
