import { CalendarClock } from 'lucide-react'
import { MealTimeFields } from '../meal-time-fields'
import { joinNote, mealCompany } from '../utils'
import { useMoveDish } from './use-move-dish'
import { plannedLine } from './utils'
import { Alert, Button, Modal, ModalFooter } from '@/components/common'
import { usePlanScope } from '@/hooks/plan-scope'
import { useModals } from '@/hooks/use-modals'
import { useNow } from '@/hooks/use-now'
import {
  useMealsFromToday,
  usePlannedMealsScope,
  usePlannedMealsStatus,
} from '@/hooks/use-planned-meals'
import type { MoveDishProps } from './types'

/**
 * Moves a dish not cooked to another meal still to come, earlier or later,
 * on the plan it's on: a missed one onto the plan again, or one to come to
 * another day. It starts on the next meal of its kind, and says what else
 * is planned for the meal chosen, which the dish joins, and in a household,
 * which plan it's on. It can't go to a meal that has it already.
 */
export function MoveDishModal({
  open = true,
  dish,
  onMove,
  onMoved,
}: Readonly<MoveDishProps>) {
  const { closeModal } = useModals()
  const planStatus = usePlannedMealsStatus()
  const plan = usePlanScope()
  // The plan whose meals it compares with, which it's on
  const on = usePlannedMealsScope() ?? plan.scope
  // Cooked ones too, as the plan can't hold a recipe twice for one meal
  const planned = useMealsFromToday()
  const now = useNow()

  const close = () => {
    closeModal('MoveDishModal')
  }

  const { time, days, slots, change, saving, error, move } = useMoveDish(
    dish,
    onMove,
    to => {
      onMoved(to)
      close()
    },
  )
  const { already, others } = mealCompany(planned, time, dish.recipe.id)

  // It stays open while it moves, so it can say if it couldn't
  const onClose = () => {
    if (!saving) close()
  }

  return (
    <Modal
      title='Move dish'
      subtitle={
        <div className='text-sm text-text-secondary'>
          <p>{dish.recipe.title}</p>
          <p>{plannedLine(dish, now)}</p>
          {plan.showSwitch && (
            <p>
              {on === 'household' ? 'On the household’s plan' : 'On your plan'}
            </p>
          )}
        </div>
      }
      isOpen={open}
      onClose={onClose}
    >
      <div className='flex flex-col gap-4'>
        <MealTimeFields
          time={time}
          days={days}
          slots={slots}
          now={now}
          onChange={change}
        />

        <p aria-live='polite' className='text-sm text-text-secondary'>
          {joinNote(already, others)}
        </p>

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
            icon={CalendarClock}
            loading={saving}
            disabled={already}
            onClick={move}
          >
            Move
          </Button>
        </ModalFooter>
      </div>
    </Modal>
  )
}
