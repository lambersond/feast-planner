'use client'

import { BookmarkPlus } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { SaveAnywherePanel } from './save-anywhere-panel'
import { useDismissed } from './use-dismissed'
import { Popover } from '@/components/common'
import {
  useChromeExtensionUrl,
  useExtensionInstalled,
} from '@/hooks/use-extension'

const DISMISSED = 'feast-planner:save-anywhere'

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
    // sits above that. Never on paper, though a mouse is there
    <div className='fixed right-6 bottom-6 z-30 hidden pointer-fine:block max-md:bottom-[calc(5.4375rem+max(0.625rem,env(safe-area-inset-bottom)))] print:hidden!'>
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
