import { Lock } from 'lucide-react'
import { STAYS_PRIVATE_LABEL } from '../utils/recipe-access'
import { Tooltip } from '@/components/common'

/**
 * "Imported", with a lock, where a recipe's maker would otherwise make it
 * public: pressed, it says why the recipe stays private.
 */
export function StaysPrivate({ details }: Readonly<{ details: string }>) {
  return (
    <Tooltip
      title={details}
      openOnClick
      asChild
      contentContainerClasses='z-10000 max-w-xs rounded-lg bg-card px-3 py-2 text-sm text-text-primary shadow-md'
    >
      <button
        type='button'
        aria-label={`${STAYS_PRIVATE_LABEL}: why it’s locked`}
        className='inline-flex h-9 w-fit cursor-pointer items-center gap-1.5 rounded-full bg-tertiary px-3.5 text-sm font-semibold text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-[state=open]:text-text-primary pointer-coarse:h-11'
      >
        <Lock aria-hidden className='size-4 shrink-0' />
        {STAYS_PRIVATE_LABEL}
      </button>
    </Tooltip>
  )
}
