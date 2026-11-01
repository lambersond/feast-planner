import { Search } from 'lucide-react'
import type { RecipeSearchProps } from './types'

/** The search box for the recipes, by name or tag. */
export function RecipeSearch({
  ref,
  query,
  onChange,
}: Readonly<RecipeSearchProps>) {
  return (
    <div className='relative w-full sm:w-80'>
      <Search
        aria-hidden
        className='pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-text-secondary'
      />
      <input
        ref={ref}
        type='search'
        aria-label='Search recipes'
        placeholder='Search by name or tag'
        value={query}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          // Escape clears the search, so it's quick to start over
          if (event.key === 'Escape' && query) {
            event.preventDefault()
            onChange('')
          }
        }}
        className='block h-12 w-full rounded-xl border border-border-dark bg-card pr-3.5 pl-11 text-text-primary outline-none placeholder:text-text-secondary focus:border-primary'
      />
    </div>
  )
}
