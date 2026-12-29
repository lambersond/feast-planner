import clsx from 'clsx'
import type { SpinnerProps } from './types'

/**
 * A small spinning ring, in the text's color, beside what's being waited
 * for. Screen readers skip it, so what it's beside says so.
 */
export function Spinner({ className }: Readonly<SpinnerProps>) {
  return (
    <span
      aria-hidden
      className={clsx(
        'inline-block shrink-0 animate-spin rounded-full border-2 border-solid border-current border-r-transparent',
        className,
      )}
    />
  )
}
