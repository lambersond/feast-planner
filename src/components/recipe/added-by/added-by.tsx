import { UserRound } from 'lucide-react'
import { whose } from './utils'

/** "Sam’s", small, under the title of another member's recipe. */
export function AddedBy({ addedBy }: Readonly<{ addedBy?: string }>) {
  if (!addedBy) return

  return (
    <p className='flex min-w-0 items-center gap-1 text-sm text-text-secondary'>
      <UserRound aria-hidden className='size-3.5 shrink-0' />
      <span className='truncate'>{whose(addedBy)}</span>
    </p>
  )
}
