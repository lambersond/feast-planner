import type { ModalProps } from '../types'

export interface ConfirmationModalProps extends ModalProps {
  title?: string
  message?: string
  confirmLabel?: string
  /**
   * Runs when confirmed. The modal waits for a returned promise and stays
   * open to show the message if it throws.
   */
  onConfirm: () => unknown
}
