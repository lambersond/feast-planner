import { Button } from '@/components/common'
import type { NoMatchesProps } from './types'

/** When no recipe matches the search or tag, with a way back to them all. */
export function NoMatches({ search, onShowAll }: Readonly<NoMatchesProps>) {
  const message = search
    ? `No recipes match “${search}”`
    : 'No recipes with that tag'

  return (
    <div className='flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border-dark px-6 py-16 text-center'>
      <p className='font-display text-xl'>{message}</p>
      <Button variant='secondary' onClick={onShowAll}>
        Show all recipes
      </Button>
    </div>
  )
}
