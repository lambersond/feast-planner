import type { ReactNode } from 'react'

export type ModalSize = 'sm' | 'md' | 'lg'

export type ModalProps = {
  children: ReactNode
  title: string
  /** A line under the title, read out when the modal opens. */
  description?: string
  isOpen?: boolean
  onClose?: VoidFunction
  /** `sm` stays a small card on phones; larger modals fill the screen. */
  size?: ModalSize
  /**
   * Whether clicking outside closes the modal. Turn it off for forms, so a
   * stray click doesn't throw away edits. Escape and the close button
   * still work.
   */
  closeOnBackdropClick?: boolean
}
