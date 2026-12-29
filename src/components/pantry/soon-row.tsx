import { CircleAlert } from 'lucide-react'
import { SuggestionLine } from './suggestion-line'
import type { SoonRowProps } from './types'

/**
 * Something soon to expire, as "Spinach · Expires tomorrow", with the
 * recipes that use it, each linking to it, with how much of it is at home
 * and Plan it, and then how many more use it but need too many things.
 */
export function SoonRow({
  row: { item, expires, recipes, more },
  onPlan,
}: Readonly<SoonRowProps>) {
  return (
    <li className='flex flex-col gap-2 border-t border-border-light py-3'>
      {/* Names people add can be long without a space */}
      <h3 className='flex items-center gap-1.5 wrap-anywhere'>
        <CircleAlert aria-hidden className='size-4 shrink-0 text-warning' />
        <span>
          <span className='font-semibold'>{item.name}</span>
          {` · ${expires}`}
        </span>
      </h3>
      {recipes.length > 0 && (
        <ul className='flex flex-col gap-2'>
          {recipes.map(suggestion => (
            <li key={suggestion.recipe.id}>
              <SuggestionLine
                suggestion={suggestion}
                size='sm'
                onPlan={() => onPlan(suggestion)}
              />
            </li>
          ))}
        </ul>
      )}
      {more && <p className='text-sm text-text-secondary'>{more}</p>}
    </li>
  )
}
