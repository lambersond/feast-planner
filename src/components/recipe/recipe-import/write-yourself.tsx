import { useId } from 'react'
import { PencilLine } from 'lucide-react'
import { Button } from '@/components/common'
import type { WriteYourselfProps } from './types'

/** Writing a recipe in by hand, as from a card, a book or memory. */
export function WriteYourself({
  disabled,
  onWrite,
}: Readonly<WriteYourselfProps>) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-3'>
      <div>
        <h3 id={headingId} className='font-semibold'>
          Write it yourself
        </h3>
        <p className='text-sm text-text-secondary'>
          Type in a recipe from a card, a book or memory.
        </p>
      </div>
      <Button
        variant='secondary'
        icon={PencilLine}
        disabled={disabled}
        onClick={onWrite}
        className='self-start'
      >
        Write a recipe
      </Button>
    </section>
  )
}
