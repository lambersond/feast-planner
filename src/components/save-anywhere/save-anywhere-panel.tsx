import { useEffect, useId, useState } from 'react'
import { Puzzle } from 'lucide-react'
import Link from 'next/link'
import { buttonStyles, usePopover } from '@/components/common'
import { BookmarkletLink } from '@/components/recipe/bookmarklet'
import type { SaveAnywherePanelProps } from './types'

// How to save recipes from other sites: adding the Chrome extension where it
// can be added, dragging the bookmarklet to the bookmarks bar otherwise
export function SaveAnywherePanel({
  extensionUrl,
  onDismiss,
}: Readonly<SaveAnywherePanelProps>) {
  const headingId = useId()
  const { setLabelId } = usePopover()
  const [clicked, setClicked] = useState(false)

  useEffect(() => {
    setLabelId(headingId)
  }, [headingId, setLabelId])

  return (
    <div className='flex w-84 flex-col gap-3 rounded-xl border border-border-light bg-paper p-4 text-sm shadow-xl'>
      <p id={headingId} className='text-base font-semibold'>
        Save recipes from anywhere
      </p>
      {extensionUrl ? (
        <>
          <p className='text-text-secondary'>
            Add Feast Planner to Chrome, then click its button on any recipe to
            save it here.
          </p>
          <a
            href={extensionUrl}
            target='_blank'
            rel='noreferrer'
            className={buttonStyles({ className: 'w-full' })}
          >
            <Puzzle className='size-4' />
            Add to Chrome
          </a>
        </>
      ) : (
        <>
          <p className='text-text-secondary'>
            Drag this button to your bookmarks bar, then click it on any recipe
            to save it here.
          </p>
          <BookmarkletLink onClick={() => setClicked(true)} />
          {clicked && (
            <p role='status' className='text-text-secondary'>
              Drag it to your bookmarks bar rather than clicking it here.
            </p>
          )}
        </>
      )}
      <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1'>
        <Link
          href='/save'
          className='whitespace-nowrap text-primary hover:underline'
        >
          {extensionUrl ? 'Use a bookmark instead' : 'How it works'}
        </Link>
        <button
          type='button'
          onClick={onDismiss}
          className='cursor-pointer whitespace-nowrap text-text-secondary hover:text-text-primary'
        >
          Don’t show again
        </button>
      </div>
    </div>
  )
}
