import { Button } from '@/components/common/button'
import { namesPhrase } from '@/utils/pantry-messages'
import type { AddIdeaProps } from './types'

/**
 * Add on a swap idea in the recipe form, which puts it in its row's swaps,
 * then reads ✓ Added, keeping focus. An idea the row has already reads so
 * from the start. Nothing while the row has no room for another.
 */
export function AddIdea({ idea, state, onAdd }: Readonly<AddIdeaProps>) {
  if (state === 'full') return

  // As the row's swaps have it, mid-sentence, as "ground chicken"
  const swap = namesPhrase([idea.use])
  const added = state === 'added'

  return (
    <Button
      variant={added ? 'ghost' : 'secondary'}
      aria-label={`${added ? 'Added' : 'Add'} ${swap} as a swap`}
      // Still focusable, so focus stays on it once it's added
      aria-disabled={added || undefined}
      onClick={added ? undefined : () => onAdd(swap)}
    >
      {added ? '✓ Added' : 'Add'}
    </Button>
  )
}
