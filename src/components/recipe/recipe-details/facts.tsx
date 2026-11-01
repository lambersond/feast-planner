import clsx from 'clsx'
import { factsOf } from './utils'
import type { RecipeDetail } from '@/schemas/types'

export function Facts({ recipe }: Readonly<{ recipe: RecipeDetail }>) {
  const facts = factsOf(recipe)

  if (facts.length === 0) return

  // Three to a row on phones; one row with dividers on larger screens
  return (
    <dl className='grid grid-cols-3 gap-x-2 gap-y-3 border-y border-border-light py-3 md:flex md:flex-wrap md:gap-0 md:py-0'>
      {facts.map(([label, value]) => (
        <div
          key={label}
          className={clsx(
            'md:border-l md:border-border-light md:px-6 md:py-3.5 md:first:border-l-0 md:first:pl-0 md:last:pr-0',
            label === 'Calories' && 'max-md:col-span-2',
          )}
        >
          <dt className='text-sm text-text-secondary'>{label}</dt>
          <dd className='font-semibold md:text-xl'>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
