import clsx from 'clsx'
import { createPortal } from 'react-dom'
import { useHeight } from './use-height'
import type { PageEndRoomProps } from './types'

/**
 * Room at the very end of the page for a control that floats at the
 * bottom of the screen: scrolled to the end, the control covers nothing on
 * the page. It stays as tall as the
 * control, however that wraps on a narrow screen. Only for controls shown
 * once the page is in the browser, as the room is added to the page there.
 */
export function PageEndRoom({
  control,
  className,
}: Readonly<PageEndRoomProps>) {
  const height = useHeight(control)

  return createPortal(
    <div
      aria-hidden
      className={clsx('print:hidden', className)}
      style={{ height }}
    />,
    document.body,
  )
}
