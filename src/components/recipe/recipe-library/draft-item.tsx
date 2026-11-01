import { FilePen, Trash2 } from 'lucide-react'
import { draftNote, titleOf } from './utils'
import { Button } from '@/components/common'
import type { DraftItemProps } from './types'

/** A draft in the list, with where it came from and what it's missing. */
export function DraftItem({
  draft,
  opening,
  onFinish,
  onDiscard,
}: Readonly<DraftItemProps>) {
  const title = titleOf(draft)
  const note = draftNote(draft)

  return (
    <li className='flex items-center gap-3 py-2.5'>
      <div className='min-w-0 flex-1'>
        <p className='truncate font-display text-lg'>{title}</p>
        {note && <p className='truncate text-sm text-text-secondary'>{note}</p>}
      </div>
      <Button
        variant='secondary'
        size='sm'
        icon={FilePen}
        loading={opening}
        aria-label={`Finish ${title}`}
        onClick={onFinish}
      >
        Finish
      </Button>
      <button
        type='button'
        aria-label={`Discard ${title}`}
        onClick={onDiscard}
        className='grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-danger/10 hover:text-danger focus-visible:outline-2 focus-visible:outline-primary'
      >
        <Trash2 aria-hidden className='size-5' />
      </button>
    </li>
  )
}
