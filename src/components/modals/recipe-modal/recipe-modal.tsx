import { Modal } from '../../common/modal'
import { RecipeForm } from '../../recipe/recipe-form'
import type { RecipeModalProps } from './types'

export function RecipeModal({ recipe, onClose, open = true }: Readonly<RecipeModalProps>) {
  if (!open) return null

  return (
    <Modal title={recipe?.id ? 'Edit Recipe' : 'Add New Recipe'} isOpen={open} onClose={onClose}>
      <RecipeForm recipe={recipe} onSubmit={onClose} onClose={onClose} />
    </Modal>
  )
}
