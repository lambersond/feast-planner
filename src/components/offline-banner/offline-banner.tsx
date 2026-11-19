'use client'

import clsx from 'clsx'
import {
  CircleAlert,
  CloudCheck,
  CloudUpload,
  type LucideIcon,
  WifiOff,
} from 'lucide-react'
import { useOfflineBanner } from './use-offline-banner'
import type { BannerTone } from './types'

const TONES: Record<BannerTone, { Icon: LucideIcon; box: string }> = {
  offline: { Icon: WifiOff, box: 'border-warning/40 bg-warning/10' },
  waiting: { Icon: CloudUpload, box: 'border-info/40 bg-info/10' },
  synced: { Icon: CloudCheck, box: 'border-success/40 bg-success/10' },
  dropped: { Icon: CircleAlert, box: 'border-warning/40 bg-warning/10' },
}

/**
 * Under the app bar, on every page: that the app's offline, and what it
 * shows, with the shopping list's changes waiting to sync, and what became
 * of them once they're sent. Read out as it changes, without interrupting.
 * The region's always there, so it is; it takes room only while it says
 * something.
 */
export function OfflineBanner() {
  const message = useOfflineBanner()
  const tone = message && TONES[message.tone]

  return (
    <div role='status' className='print:hidden'>
      {message && tone && (
        <p
          className={clsx(
            'flex items-center justify-center gap-2 border-b px-4 py-2 text-center text-sm text-text-primary',
            tone.box,
          )}
        >
          <tone.Icon aria-hidden className='size-4 shrink-0' />
          {message.text}
        </p>
      )}
    </div>
  )
}
