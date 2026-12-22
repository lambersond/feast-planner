import type { ReactNode } from 'react'

export type AlertTone = 'info' | 'warning' | 'error' | 'success'

export type AlertProps = {
  tone?: AlertTone
  title?: string
  /** A button or link shown under the message, e.g. a way to recover. */
  action?: ReactNode
  children?: ReactNode
  className?: string
  /**
   * Whether it's announced as it shows, as a status, or an alert when it's
   * urgent. Off when what's around it says it instead.
   */
  live?: boolean
}
