import clsx from 'clsx'
import type { DropLineProps } from './types'

// Halfway into the gap between rows
const EDGES = { top: '-top-[5px]', bottom: '-bottom-[5px]' }

/** Where a row being dragged would land, along an edge of the row beside it. */
export function DropLine({ at }: Readonly<DropLineProps>) {
  return (
    <span
      aria-hidden
      data-testid='drop-line'
      className={clsx(
        'pointer-events-none absolute inset-x-0 h-0.5 rounded-full bg-primary',
        EDGES[at],
      )}
    />
  )
}
