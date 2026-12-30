import { ideaKey } from '../swap-ideas/utils'
import { SWAP_IDEAS } from './constants'
import { keepLabel, keepNote } from './utils'
import { Alert, Button } from '@/components/common'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import type { KeepIdeaProps } from './types'

/**
 * What can be done with a swap idea on a recipe's page, by what it is to
 * the person's kitchen: Keep it as their swap, or Keep it instead of the
 * swap kept, which it names; that it's kept; or, for a lighter version of
 * the line's own food, that the pantry counts it as that already. Nothing
 * on a line without one need. Why it wasn't kept shows under it.
 */
export function KeepIdea({
  idea,
  state,
  lineName,
  keeper,
}: Readonly<KeepIdeaProps>) {
  const key = ideaKey(idea)
  const note = keepNote(idea, state, keeper.needs)

  if (state === 'none') return
  if (state === 'counts') {
    return <p className='text-sm text-text-secondary'>{note}</p>
  }
  if (state === 'kept') {
    return (
      <p
        ref={keeper.actionRef(key)}
        tabIndex={-1}
        className='text-sm font-semibold text-text-primary outline-none'
      >
        <span aria-hidden className='text-success'>
          ✓
        </span>{' '}
        {SWAP_IDEAS.kept}
      </p>
    )
  }

  const instead = state === 'instead'
  const error = keeper.failure?.key === key ? keeper.failure.message : ''

  return (
    <>
      {note && <p className='text-sm text-text-primary'>{note}</p>}
      <Button
        ref={keeper.actionRef(key)}
        variant='secondary'
        aria-label={keepLabel(idea, lineName, instead)}
        loading={keeper.keeping === key}
        disabled={keeper.offline || keeper.keeping !== undefined}
        title={keeper.offline ? OFFLINE_MESSAGE : undefined}
        onClick={() => keeper.keep(idea)}
      >
        {instead ? SWAP_IDEAS.keepInstead : SWAP_IDEAS.keep}
      </Button>
      {error && (
        <Alert tone='error' className='self-stretch'>
          {error}
        </Alert>
      )}
    </>
  )
}
