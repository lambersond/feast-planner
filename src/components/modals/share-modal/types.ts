import type { ModalProps } from '../types'

export type ShareModalProps = Omit<ModalProps, 'onClose'> & {
  /** The recipe to share a copy of: the person made it, or saved it public. */
  recipe: { id: number; title: string }
}

/** Where the person's link to the recipe stands. */
export type ShareLinkState =
  /** Getting their link, or making a new one. */
  | { step: 'loading' }
  /** Their link, to copy or share, and when it stops working. */
  | { step: 'shown'; url: string; expiresAt: string }
  /** Stopped, so it no longer works, and a new one can be made. */
  | { step: 'stopped' }
  /** Their link couldn't be got or made, and why. */
  | { step: 'failed'; message: string }

/** Whether copying the link worked, once tried. */
export type Copied = 'copied' | 'failed'

export type ShownLinkProps = {
  url: string
  expiresAt: string
  copied?: Copied
  /** Whether the browser can hand the link to an app, as phones can. */
  canShareOut: boolean
  stopping: boolean
  /** Why stopping didn't work, if it didn't. */
  problem?: string
  onCopy: VoidFunction
  onShare: VoidFunction
  onStop: VoidFunction
}
