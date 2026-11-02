import clsx from 'clsx'
import type { DropLineProps } from './types'

// Halfway into the gap between rows
const EDGES = { top: '-top-[5px]', bottom: '-bottom-[5px]' }

/**
 * Where a row being dragged would land, along an edge of the row beside it,
 * drawn over the row being dragged, which is lifted above the rest and often
 * covers it.
 */
export function DropLine({ at }: Readonly<DropLineProps>) {
  return (
    <span
      aria-hidden
      data-testid='drop-line'
      className={clsx(
        'pointer-events-none absolute inset-x-0 z-20 h-0.5 rounded-full bg-primary',
        EDGES[at],
      )}
    />
  )
}
