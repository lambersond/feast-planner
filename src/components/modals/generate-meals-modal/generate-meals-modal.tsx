import { CalendarDays, Plus } from 'lucide-react'
import { MealPlanner } from './meal-planner'
import { Alert, Button, CircularLoader, Modal } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import { usePlannedMealsStatus } from '@/hooks/use-planned-meals'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import type { GenerateMealsProps } from './types'

/** The meal planner, once there are recipes to plan with. */
export function GenerateMealsModal({
  open = true,
}: Readonly<GenerateMealsProps>) {
  const { closeModal, openModal } = useModals()
  const recipes = useRecipes()
  const status = useRecipesStatus()
  const planStatus = usePlannedMealsStatus()

  const onClose = () => {
    closeModal('GenerateMealsModal')
  }

  const addRecipe = () => {
    onClose()
    openModal('RecipeModal', {})
  }

  // Picking waits for the plan too, so picks don't land on meals already
  // planned. If the plan fails to load, picking still works.
  const loading =
    status === 'idle' ||
    status === 'loading' ||
    (status === 'ready' && (planStatus === 'idle' || planStatus === 'loading'))
  const ready = !loading && status === 'ready'

  return (
    <Modal
      title='Plan meals'
      subtitle={
        <p className='text-sm text-text-secondary'>
          Pick meals from your recipes, then choose when to have them.
        </p>
      }
      isOpen={open}
      onClose={onClose}
      width='md:w-xl!'
    >
      {loading && (
        <div className='py-16'>
          <CircularLoader label='Loading your recipes' />
        </div>
      )}

      {status === 'error' && (
        <Alert tone='error'>
          Your recipes couldn’t be loaded. Refresh the page to try again.
        </Alert>
      )}

      {ready && recipes.length === 0 && (
        <div className='flex flex-col items-center gap-4 py-10 text-center'>
          <CalendarDays className='size-10 text-text-tertiary' />
          <p className='max-w-xs text-text-secondary'>
            Save a few recipes first, then come back to plan your meals.
          </p>
          <Button icon={Plus} onClick={addRecipe}>
            Add a recipe
          </Button>
        </div>
      )}

      {ready && recipes.length > 0 && <MealPlanner onClose={onClose} />}
    </Modal>
  )
}
