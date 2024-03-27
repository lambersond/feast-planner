import { Modal } from '../../common/modal'
import { FoodItemForm } from '../../food-item/food-item-form'
import type { FoodItemModalProps } from './types'

export function FoodItemModal({ foodItem, onClose, open = true }: Readonly<FoodItemModalProps>) {
  if (!open) return null

  return (
    <Modal title={foodItem ? 'Edit Food Entry' : 'Add Food Entry'} isOpen={open} onClose={onClose}>
      <FoodItemForm foodItem={foodItem} onSubmit={onClose} />
    </Modal>
  )
}
