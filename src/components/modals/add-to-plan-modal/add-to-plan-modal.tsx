import { CalendarPlus } from 'lucide-react'
import { MealTimeFields } from '../meal-time-fields'
import { joinNote, mealCompany } from '../utils'
import { useAddToPlan } from './use-add-to-plan'
import {
  Alert,
  Button,
  CircularLoader,
  Modal,
  ModalFooter,
} from '@/components/common'
import { MEAL_SLOTS } from '@/constants'
import { usePlanScope } from '@/hooks/plan-scope'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import {
  usePlannedMealsScope,
  usePlannedMealsStatus,
  useUpcomingMeals,
} from '@/hooks/use-planned-meals'
import { useVariety } from '@/hooks/use-variety'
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
          <MealTimeFields
            time={time}
            days={days}
            slots={MEAL_SLOTS}
            now={now}
            onChange={move}
          />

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
