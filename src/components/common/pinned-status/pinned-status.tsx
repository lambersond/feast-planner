import clsx from 'clsx'
import { Alert } from '../alert'
import { UndoAlert } from '../undo-alert'
import type { PinnedStatusProps } from './types'

/**
 * What was just done to a row, with Undo or a link to where to go next,
 * and why a change couldn't be made, kept in sight at the bottom of the
 * screen as the page scrolls, above the tab bar on a phone. It goes last on
 * the page, so once the page is scrolled to the end it sits there and
 * covers nothing. With nothing to say, it's out of the way, and still on
 * the page, so each message is announced (UndoAlert).
 */
export function PinnedStatus({ error, ...undo }: Readonly<PinnedStatusProps>) {
  const saying = undo.message !== undefined || error !== undefined

  return (
    <div
      className={clsx(
        'bottom-[calc(4.6875rem+max(0.625rem,env(safe-area-inset-bottom)))] z-30 flex flex-col gap-2 rounded-lg bg-page md:bottom-4',
        saying ? 'sticky shadow-card' : 'absolute',
      )}
    >
      <UndoAlert {...undo} />
      {error && <Alert tone='error'>{error}</Alert>}
    </div>
  )
}
