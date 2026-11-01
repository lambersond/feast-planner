import { useId } from 'react'
import { DraftItem } from './draft-item'
import { useDraftList } from './use-draft-list'
import { Alert } from '@/components/common'
import type { DraftListProps } from './types'

/**
 * The recipes kept as drafts to finish, such as ones the extension found
 * without their steps. Finishing one opens it in the recipe form; saving it
 * there adds it to the recipes and drops the draft.
 */
export function DraftList({ openId, onOpened }: Readonly<DraftListProps>) {
  const headingId = useId()
  const { drafts, error, opening, finish, discard } = useDraftList({
    openId,
    onOpened,
  })

  if (drafts.length === 0) {
    return error ? <Alert tone='error'>{error}</Alert> : undefined
  }

  return (
    <section
      aria-labelledby={headingId}
      className='flex flex-col gap-2 rounded-2xl border border-border-light bg-card px-4 pt-4 pb-2 sm:px-5'
    >
      <div>
        <h2 id={headingId} className='font-display text-xl'>
          Drafts to finish
        </h2>
        <p className='text-sm text-text-secondary'>
          Recipes that came in missing something. Finish one to add it to your
          recipes.
        </p>
      </div>
      {error && <Alert tone='error'>{error}</Alert>}
      <ul className='flex flex-col divide-y divide-border-light'>
        {drafts.map(draft => (
          <DraftItem
            key={draft.id}
            draft={draft}
            opening={opening === draft.id}
            onFinish={() => finish(draft.id)}
            onDiscard={() => discard(draft)}
          />
        ))}
      </ul>
    </section>
  )
}
