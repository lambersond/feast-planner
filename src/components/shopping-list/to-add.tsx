import { useId } from 'react'
import { X } from 'lucide-react'
import { leftForNext } from './add-messages'
import type { ToAddProps } from './types'

// What's written splits into these, typed or said, each of which can be
// taken out of the add
export function ToAdd({
  names,
  left,
  saving,
  onDrop,
  listRef,
}: Readonly<ToAddProps>) {
  const previewId = useId()

  return (
    <div className='flex flex-col gap-1.5'>
      <p id={previewId} className='text-sm font-semibold text-text-secondary'>
        To add
      </p>
      {/* Said to be a list on an iPhone too, where one without markers
          is otherwise just a group, without how many are in it */}
      <ul
        ref={listRef}
        role='list'
        aria-labelledby={previewId}
        className='flex flex-wrap gap-2'
      >
        {names.map((name, index) => (
          <li key={name} className='flex max-w-full'>
            {/* What's being added can't be taken out of the add */}
            <button
              type='button'
              aria-label={`Don’t add ${name}`}
              disabled={saving}
              onClick={() => onDrop(index)}
              className='inline-flex min-h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-xl bg-tertiary py-1.5 pr-2.5 pl-3.5 text-left text-sm font-medium text-text-primary transition-colors hover:not-disabled:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50'
            >
              {/* Names can be long without a space, as a link is */}
              <span className='min-w-0 wrap-anywhere'>{name}</span>
              <X aria-hidden className='size-4 shrink-0 text-text-secondary' />
            </button>
          </li>
        ))}
      </ul>
      {left > 0 && (
        <p className='text-sm text-text-secondary'>{leftForNext(left)}</p>
      )}
    </div>
  )
}
