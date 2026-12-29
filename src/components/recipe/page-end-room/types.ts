import type { RefObject } from 'react'

export type PageEndRoomProps = {
  /** The control floating at the bottom of the screen, as tall as the room. */
  control: RefObject<HTMLElement | null>
  /** For screens where the control doesn't float, such as `md:hidden`. */
  className?: string
}
