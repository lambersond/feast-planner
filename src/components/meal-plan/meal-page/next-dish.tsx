import { ChevronRight } from 'lucide-react'
import type { NextDishProps } from './types'

/** At the end of a dish on its meal's page: on to the next, as its tab does. */
export function NextDish({ dish, first, onChoose }: Readonly<NextDishProps>) {
  const label = first ? 'Back to the first dish' : 'Next dish'

  return (
    <button
      type='button'
      aria-label={`${label}: ${dish.title}`}
      onClick={onChoose}
      className='flex min-h-16 w-full max-w-130 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border-light px-4 py-3 text-left transition-colors hover:border-border-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:min-h-18 md:px-5 print:hidden'
    >
      <span className='flex min-w-0 flex-col gap-0.5'>
        <span className='text-sm font-semibold text-text-secondary'>
          {label}
        </span>
        <span className='font-display text-lg md:text-xl'>{dish.title}</span>
      </span>
      <ChevronRight aria-hidden className='size-5 shrink-0' />
    </button>
  )
}
