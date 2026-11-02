import { GripVertical } from 'lucide-react'
import type { DragHandleProps } from './types'

/** Moves its row: dragged with a mouse or a finger, or with the arrow keys. */
export function DragHandle({
  label,
  hintId,
  ...handlers
}: Readonly<DragHandleProps>) {
  return (
    <button
      type='button'
      aria-label={label}
      aria-describedby={hintId}
      // Dragged with a finger, it moves the row rather than scroll the page
      className='grid size-11 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-text-secondary transition-colors select-none hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:cursor-grabbing'
      {...handlers}
    >
      <GripVertical aria-hidden className='size-5' />
    </button>
  )
}
