import { type ComponentType, lazy } from 'react'
import type { AddDishProps } from './add-dish-modal/types'
import type { AddLabelsModalProps } from './add-labels-modal/types'
import type { AddToPlanProps } from './add-to-plan-modal/types'
import type { ConfirmationModalProps } from './confirmation-modal/types'
import type { EditLabelsModalProps } from './edit-labels-modal/types'
import type { MoveDishProps } from './move-dish-modal/types'
import type { RecipeModalProps } from './recipe-modal/types'
import type { ShareModalProps } from './share-modal/types'
import type { ModalName, ModalPropsByName } from '@/hooks/types'

// What each modal is opened with, for useModals to check
declare module '@/hooks/types' {
  interface ModalPropsByName {
    RecipeModal: RecipeModalProps
    ConfirmationModal: ConfirmationModalProps
    AddDishModal: AddDishProps
    AddToPlanModal: AddToPlanProps
    MoveDishModal: MoveDishProps
    ShareModal: ShareModalProps
    EditLabelsModal: EditLabelsModalProps
    AddLabelsModal: AddLabelsModalProps
  }
}

export const MODALS = {
  RecipeModal: lazy(() =>
    import('./recipe-modal').then(module => ({
      default: module.RecipeModal,
    })),
  ),
  ConfirmationModal: lazy(() =>
    import('./confirmation-modal').then(module => ({
      default: module.ConfirmationModal,
    })),
  ),
  AddDishModal: lazy(() =>
    import('./add-dish-modal').then(module => ({
      default: module.AddDishModal,
    })),
  ),
  AddToPlanModal: lazy(() =>
    import('./add-to-plan-modal').then(module => ({
      default: module.AddToPlanModal,
    })),
  ),
  MoveDishModal: lazy(() =>
    import('./move-dish-modal').then(module => ({
      default: module.MoveDishModal,
    })),
  ),
  ShareModal: lazy(() =>
    import('./share-modal').then(module => ({
      default: module.ShareModal,
    })),
  ),
  EditLabelsModal: lazy(() =>
    import('./edit-labels-modal').then(module => ({
      default: module.EditLabelsModal,
    })),
  ),
  AddLabelsModal: lazy(() =>
    import('./add-labels-modal').then(module => ({
      default: module.AddLabelsModal,
    })),
  ),
} satisfies { [M in ModalName]: ComponentType<ModalPropsByName[M]> }
