import { UserRound } from 'lucide-react'
import type { RecipeSummary } from '@/schemas/recipe-schema'

/** Whose a recipe is, such as "Sam’s", by the member it came from. */
export const whose = (addedBy: string) => `${addedBy}’s`

/**
 * Whether a recipe is another household member's. Only who added it can
 * edit or delete it, make it public or private, or change its photo.
 */
export const isAnotherMembers = (recipe: Pick<RecipeSummary, 'addedBy'>) =>
  Boolean(recipe.addedBy)

/** "Sam’s", small, under the title of another member's recipe. */
export function AddedBy({ addedBy }: Readonly<{ addedBy?: string }>) {
  if (!addedBy) return

  return (
    <p className='flex min-w-0 items-center gap-1 text-sm text-text-secondary'>
      <UserRound aria-hidden className='size-3.5 shrink-0' />
      <span className='truncate'>{whose(addedBy)}</span>
    </p>
  )
}
