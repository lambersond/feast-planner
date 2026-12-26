import type { AddToPantry } from '../types'
import type { ReceiptRead } from '@/schemas/types'
import type { RefObject } from 'react'

export type ReceiptImportProps = {
  /** Adds the names ticked to the pantry, answering how that went. */
  onAdd: AddToPantry
  /**
   * Closes the panel, throwing its photos and ticks away: on Cancel, and
   * once the names ticked are added.
   */
  onClose: VoidFunction
  /** Closes the panel, to type what was bought in the add field instead. */
  onTypeThemIn: VoidFunction
}

export type ReceiptReviewProps = Pick<
  ReceiptImportProps,
  'onAdd' | 'onClose'
> & {
  /** What was read off the receipt, to tick what to keep and add it. */
  found: ReceiptRead
  /** Aborted once the panel's closed, so an add on its way isn't waited for. */
  closed: RefObject<AbortSignal | undefined>
}
