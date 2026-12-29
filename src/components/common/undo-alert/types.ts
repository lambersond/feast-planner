import type { Ref } from 'react'

/** Where to go after what was just done, such as the shopping list. */
export type StatusLink = { href: string; label: string }

export type UndoAlertProps = {
  /** What was just done; without it, there's nothing to see. */
  message?: string
  /** Whether it's being put back right now. */
  undoing: boolean
  undoRef?: Ref<HTMLButtonElement>
  /** Puts it back; without it, there's no Undo. */
  onUndo?: () => void
  /** Where to go next, shown when there's no Undo. */
  link?: StatusLink
  /** Told when a pointer is on the message, and when it leaves. */
  onPointerOver?: () => void
  onPointerLeave?: () => void
}
