import type { ReactNode } from 'react'

export type ModalProps = {
  children: ReactNode
  headerClassName?: string
  title: string
  subtitle?: ReactNode
  isOpen: boolean
  onClose: VoidFunction
  width?: string
  fullHeight?: boolean
  fullScreen?: boolean
  disableContainerStyles?: boolean
  containerClassName?: string
  /**
   * Whether clicking the backdrop closes the modal. Turn it off for forms, so
   * a stray click doesn't throw away edits. Escape and the close button
   * still work.
   */
  closeOnBackdropClick?: boolean
}
