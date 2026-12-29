import { useRef } from 'react'
import { Tags } from 'lucide-react'
import { PageEndRoom } from '../page-end-room'
import { selectedPhrase } from './utils'
import { Button } from '@/components/common'
import type { SelectionBarProps } from './types'

/**
 * While recipes are selected: how many, with ways to select every one
 * shown, clear them, add labels to them, and stop selecting. On phones it
 * stays at the bottom of the screen, above the tab bar and over the button
 * to save from anywhere, which a narrow window with a mouse shows there,
 * with room for it at the very end of the page; larger screens keep it at
 * the top of the recipes as they scroll.
 */
export function SelectionBar({
  count,
  hidden,
  onSelectShown,
  onClear,
  onAdd,
  onDone,
}: Readonly<SelectionBarProps>) {
  const bar = useRef<HTMLDivElement>(null)

  return (
    <>
      {/* So it covers neither the last recipe nor the footer's links */}
      <PageEndRoom control={bar} className='md:hidden' />
      <div
        ref={bar}
        role='region'
        aria-label='Selected recipes'
        className='z-30 border-border-light bg-appbar/95 backdrop-blur-sm max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(3.9375rem+max(0.625rem,env(safe-area-inset-bottom)))] max-md:z-40 max-md:border-t md:sticky md:top-18 md:rounded-2xl md:border'
      >
        <div className='flex flex-wrap items-center gap-2 px-4 py-3'>
          <div className='flex min-w-0 items-center gap-3 max-md:basis-full max-md:justify-between'>
            <p aria-live='polite' className='font-semibold'>
              {selectedPhrase(count, hidden)}
            </p>
            <Button variant='secondary' onClick={onDone}>
              Done
            </Button>
          </div>
          <div className='flex flex-wrap gap-2 max-md:basis-full md:ml-auto'>
            <Button variant='ghost' onClick={onSelectShown}>
              Select all shown
            </Button>
            <Button variant='ghost' disabled={count === 0} onClick={onClear}>
              Clear
            </Button>
            <Button
              icon={Tags}
              disabled={count === 0}
              onClick={onAdd}
              className='max-md:flex-1'
            >
              Add labels
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}
