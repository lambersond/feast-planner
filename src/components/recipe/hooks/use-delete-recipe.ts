import { useModals } from '@/hooks/use-modals'
import { useDataApis } from '@/hooks/use-recipes'
import type { RecipeSummary } from '@/schemas/types'

/** Asks before deleting a recipe, then deletes it and drops it from lists. */
export function useDeleteRecipe() {
  const { openModal } = useModals()
  const { deleteRecipe } = useDataApis()

  return (
    recipe: Pick<RecipeSummary, 'id' | 'title'>,
    onDeleted?: VoidFunction,
  ) => {
    openModal('ConfirmationModal', {
      title: 'Delete this recipe?',
      message: `“${recipe.title}” will be deleted for good.`,
      confirmLabel: 'Delete recipe',
      onConfirm: async () => {
        const response = await fetch(`/api/recipe/${recipe.id}`, {
          method: 'DELETE',
          credentials: 'include',
        }).catch(() => {})

        if (!response?.ok) {
          throw new Error("The recipe couldn't be deleted. Try again.")
        }
        deleteRecipe(recipe.id)
        onDeleted?.()
      },
    })
  }
}
