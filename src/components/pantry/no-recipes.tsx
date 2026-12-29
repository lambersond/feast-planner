import { Plus } from 'lucide-react'
import { Button } from '@/components/common'
import { useModals } from '@/hooks/use-modals'

/**
 * What you can make before there are any recipes: what saving some does,
 * and Add a recipe.
 */
export function NoRecipes() {
  const { openModal } = useModals()

  return (
    <>
      <p>
        Save some recipes, and the ones you can make with your pantry show up
        here.
      </p>
      <Button icon={Plus} onClick={() => openModal('RecipeModal', {})}>
        Add a recipe
      </Button>
    </>
  )
}
