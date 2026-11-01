import { ImagePlus, RotateCcw } from 'lucide-react'
import { Alert, Button } from '@/components/common'
import type { NotAddedProps } from './types'

// Over the foot of the photo picked, so it's clear which wasn't added.
// Positioned, as the photo is, or the photo would cover it
export function NotAdded({
  message,
  retryRef,
  onRetry,
  onChooseAnother,
}: Readonly<NotAddedProps>) {
  return (
    <div className='relative w-full self-end p-3 md:p-4'>
      <div className='rounded-lg bg-paper'>
        <Alert
          tone='error'
          action={
            <div className='flex flex-wrap gap-2'>
              <Button
                ref={retryRef}
                variant='secondary'
                size='sm'
                icon={RotateCcw}
                onClick={onRetry}
              >
                Try again
              </Button>
              <Button
                variant='secondary'
                size='sm'
                icon={ImagePlus}
                onClick={onChooseAnother}
              >
                Choose another
              </Button>
            </div>
          }
        >
          {message}
        </Alert>
      </div>
    </div>
  )
}
