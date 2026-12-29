import type { UndoAlertProps } from '../undo-alert/types'

export type PinnedStatusProps = Pick<
  UndoAlertProps,
  'message' | 'undoing' | 'onUndo' | 'link'
> & {
  /** Why the last change couldn't be made. */
  error?: string
}
