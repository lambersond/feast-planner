import { User } from 'lucide-react'

// Marks a line of the person's own list, shown beside the household's, in
// words as well as with the icon. Read after the line's name and amount,
// as in "Onions, 1, Just you".
export function JustYouTag() {
  return (
    <span className='ml-2 inline-flex items-center gap-1 rounded-full bg-tertiary px-2 py-0.5 align-middle text-xs font-semibold text-text-secondary'>
      <User aria-hidden className='size-3.5 shrink-0' />
      <span className='sr-only'>, </span>
      Just you
    </span>
  )
}
