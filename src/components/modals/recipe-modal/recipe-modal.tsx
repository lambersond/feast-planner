import { Modal } from '../../common/modal'
import { RecipeForm } from '../../recipe/recipe-form'
import { useModals } from '@/hooks/use-modals'
import type { RecipeModalProps } from './types'

export function RecipeModal({
  recipe,
  open = true,
}: Readonly<RecipeModalProps>) {
  const { closeModal } = useModals()

  const onClose = () => {
    closeModal('RecipeModal')
  }

  return (
    <Modal
      title={recipe?.id ? 'Edit Recipe' : 'Add New Recipe'}
      isOpen={open}
      onClose={onClose}
    >
      <RecipeForm recipe={recipe} onSubmit={onClose} onClose={onClose} />
    </Modal>
  )
}
