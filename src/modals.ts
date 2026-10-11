import { lazy } from 'react'

export const MODALS = {
  RecipeModal: lazy(() =>
    import('./components/modals/recipe-modal').then(module => ({
      default: module.RecipeModal,
    })),
  ),
  GenerateMealsModal: lazy(() =>
    import('./components/modals/generate-meals-modal').then(module => ({
      default: module.GenerateMealsModal,
    })),
  ),
  ConfirmationModal: lazy(() =>
    import('./components/modals/confirmation-modal').then(module => ({
      default: module.ConfirmationModal,
    })),
  ),
  AddDishModal: lazy(() =>
    import('./components/modals/add-dish-modal').then(module => ({
      default: module.AddDishModal,
    })),
  ),
  AddToPlanModal: lazy(() =>
    import('./components/modals/add-to-plan-modal').then(module => ({
      default: module.AddToPlanModal,
    })),
  ),
}
