import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export type MenuItem = {
  key: string
  label: string
  icon?: LucideIcon
  onSelect: VoidFunction
}

export type MenuProps = {
  /** Names the trigger button and the menu for screen readers. */
  label: string
  /** What the trigger button shows, such as an avatar. */
  trigger: ReactNode
  items: MenuItem[]
  /** Shown above the items, e.g. who is signed in. */
  header?: ReactNode
  triggerClassName?: string
}
