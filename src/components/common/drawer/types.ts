import type { ReactNode } from 'react'

export type DrawerProps = {
  isOpen: boolean
  /** What's in it, which names it as its heading. */
  title: string
  onClose: VoidFunction
  children: ReactNode
}
