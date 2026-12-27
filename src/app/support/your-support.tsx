import { useId } from 'react'
import { Heart } from 'lucide-react'
import { Alert, Button } from '@/components/common'
import { MANAGE_HINT } from '@/components/support/constants'
import { SUPPORT_PRICES } from '@/constants/support'
import type { YourSupportProps } from './types'

/**
 * Thanks for supporting Feast Planner at a tier, with the way to manage it
 * at Stripe, which says why when it can't be opened.
 */
export function YourSupport({
  tier,
  opening,
  error,
  onManage,
}: Readonly<YourSupportProps>) {
  const hintId = useId()

  return (
    <section
      aria-label='Your support'
      className='flex flex-col items-center gap-3 rounded-2xl border border-border-light bg-card px-4 py-5 text-center text-balance shadow-card sm:px-5 sm:py-6'
    >
      <span className='grid size-10 place-items-center rounded-full bg-primary text-on-primary'>
        <Heart className='size-5' />
      </span>
      <p className='text-lg font-semibold'>
        You support Feast Planner at{' '}
        <strong className='font-extrabold'>{SUPPORT_PRICES[tier].name}</strong>.
        Thank you!
      </p>
      <Button
        variant='secondary'
        loading={opening === 'portal'}
        disabled={opening !== undefined}
        aria-describedby={hintId}
        onClick={onManage}
      >
        Manage your support
      </Button>
      <p id={hintId} className='text-sm text-text-secondary'>
        {MANAGE_HINT}
      </p>
      {error && (
        <Alert tone='error' className='self-stretch text-left'>
          {error}
        </Alert>
      )}
    </section>
  )
}
