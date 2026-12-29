import { plannedSaid } from './utils'
import { useModals } from '@/hooks/use-modals'
import { mealPhrase } from '@/utils/meal-schedule'
import type { Say } from './types'
import type { Suggestion } from '@/components/pantry-suggestions/types'

/**
 * Plan it, on a recipe the pantry page suggests: opens Add to plan for it,
 * which gives focus back to Plan it as it closes, and once it's added,
 * `say`s what it was added to, and when it's missing something, to update
 * the shopping list, with a link to it.
 */
export function usePlanIt(say: Say) {
  const { openModal } = useModals()

  return ({ recipe, missing }: Suggestion) => {
    openModal('AddToPlanModal', {
      recipe: { id: recipe.id, title: recipe.title, tags: recipe.tags },
      onAdded: time => {
        // The time it's added at, as the modal may have been open a while
        const { message, link } = plannedSaid(
          mealPhrase(time, new Date()),
          missing.length > 0,
        )
        say(message, link)
      },
    })
  }
}
