'use client'

import { useEffect, useId, useState } from 'react'
import { BookmarkPlus, Puzzle } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { BookmarkletLink } from '../recipe/bookmarklet'
import { buttonStyles, Popover, usePopover } from '@/components/common'
import { useDismissed } from '@/hooks/use-dismissed'
import {
  useChromeExtensionUrl,
  useExtensionInstalled,
} from '@/hooks/use-extension'

const DISMISSED = 'feast-planner:save-anywhere'

type PanelProps = {
  /** The extension's Chrome Web Store page, when this browser can add it. */
  extensionUrl?: string
  onDismiss: () => void
}

function SaveAnywherePanel({ extensionUrl, onDismiss }: Readonly<PanelProps>) {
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

/**
 * A floating button that offers a way to save recipes from other sites: the
 * Chrome extension where it can be added, the bookmarklet otherwise. It goes
 * once the extension is installed or the person says not to show it.
 */
export function SaveAnywhereFab() {
  const { status } = useSession()
  const pathname = usePathname()
  const installed = useExtensionInstalled()
  const extensionUrl = useChromeExtensionUrl()
  const [dismissed, dismiss] = useDismissed(DISMISSED)

  if (status !== 'authenticated' || installed || dismissed) return
  // The save page already shows how, and the planner's bar would sit under it
  if (pathname === '/save' || pathname === '/plan') return

  return (
    // Only with a mouse: phones and tablets can't add extensions or drag
    // bookmarks. A narrow window has the tab bar along the bottom, so it
    // sits above that.
    <div className='fixed right-6 bottom-6 z-30 hidden pointer-fine:block max-md:bottom-[calc(5.4375rem+max(0.625rem,env(safe-area-inset-bottom)))]'>
      <Popover
        asChild
        placement='top-end'
        content={
          <SaveAnywherePanel extensionUrl={extensionUrl} onDismiss={dismiss} />
        }
      >
        <button
          type='button'
          className='flex h-12 cursor-pointer items-center gap-2 rounded-full bg-primary px-5 font-medium text-on-primary shadow-lg transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
        >
          <BookmarkPlus className='size-5' />
          Save from anywhere
        </button>
      </Popover>
    </div>
  )
}
