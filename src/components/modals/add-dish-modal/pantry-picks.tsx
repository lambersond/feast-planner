import { useId } from 'react'
import { CircleAlert, WifiOff } from 'lucide-react'
import { PANTRY_NOT_CHECKED } from '@/utils/pantry-api'
import type { PantryPicksProps } from './types'

// What the section says while it can't offer anything yet, or can't at all
const SAID = {
  loading: {
    mark: (
      <span
        aria-hidden
        className='mt-0.5 inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent'
      />
    ),
    text: 'Checking your pantry',
  },
  offline: {
    mark: <WifiOff aria-hidden className='mt-0.5 size-4 shrink-0' />,
    text: 'You’re offline. Connect to see what your pantry can make.',
  },
  error: {
    mark: <CircleAlert aria-hidden className='mt-0.5 size-4 shrink-0' />,
    text: PANTRY_NOT_CHECKED,
  },
}

/**
 * From your pantry, for an empty meal: the few recipes that use most of
 * what's in the pantry, each on its row with what the pantry has of it,
 * or one quiet line while that's checked, or why it can't be. Nothing when
 * there's nothing to offer.
 */
export function PantryPicks({ state, row }: Readonly<PantryPicksProps>) {
  const headingId = useId()
  if (state.status === 'hidden') return

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-2'>
      <h3 id={headingId} className='text-sm font-semibold text-text-secondary'>
        From your pantry
      </h3>
      {state.status === 'ready' ? (
        <ul aria-labelledby={headingId} className='flex flex-col gap-2'>
          {state.picks.map(({ recipe, note }) => row(recipe, note))}
        </ul>
      ) : (
        <p
          role='status'
          className='flex items-start gap-2 text-sm text-text-secondary'
        >
          {SAID[state.status].mark}
          {SAID[state.status].text}
        </p>
      )}
    </section>
  )
}
