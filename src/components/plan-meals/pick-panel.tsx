import { useRef } from 'react'
import { Shuffle } from 'lucide-react'
import { Button } from '@/components/common'
import type { PickPanelProps } from './types'

/**
 * The button that picks meals, or picks again once there are picks, then a
 * line saying what it picks from or why it can't yet, with Try again when
 * the pantry couldn't be checked, and quiet notes on what isn't counted.
 */
export function PickPanel({
  buttonRef,
  again,
  disabled,
  line,
  notes,
  onPick,
  onRetry,
}: Readonly<PickPanelProps>) {
  const lineRef = useRef<HTMLParagraphElement>(null)

  // Try again goes once pressed, so focus moves to the line, which then
  // says how checking again went
  const retry = () => {
    lineRef.current?.focus()
    onRetry?.()
  }

  return (
    <div className='flex flex-col gap-2'>
      <Button
        ref={buttonRef}
        variant={again ? 'secondary' : 'primary'}
        size='lg'
        icon={Shuffle}
        disabled={disabled}
        onClick={onPick}
        className='w-full'
      >
        {again ? 'Pick again' : 'Pick meals'}
      </Button>
      <p
        ref={lineRef}
        tabIndex={-1}
        className='text-center text-sm text-text-secondary outline-none'
        aria-live='polite'
      >
        {line}
      </p>
      {onRetry && (
        <Button variant='secondary' onClick={retry} className='self-center'>
          Try again
        </Button>
      )}
      {notes.length > 0 && (
        <ul className='flex flex-col gap-1 text-center text-sm text-text-secondary'>
          {notes.map(note => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
