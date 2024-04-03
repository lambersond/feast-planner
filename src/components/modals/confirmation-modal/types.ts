import type { ModalProps } from '../types'

export interface ConfirmationModalProps extends ModalProps {
  onConfirm: VoidFunction
}
