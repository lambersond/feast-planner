/** What a change would do, from the server's dry run. */
export type ChangePreview<Counts> =
  | { status: 'loading' }
  | { status: 'ready'; counts: Counts }
  | { status: 'failed'; message: string }

export type ChangeReviewOptions<Change, Counts> = {
  /** Counts what the change would do, changing nothing. */
  preview: (change: Change) => Promise<Counts>
  /** Makes the change, and counts what it did. */
  make: (change: Change) => Promise<Counts>
  /** Called once it's made, with what it did. */
  onDone: (change: Change, counts: Counts) => void
  /** What's said when it couldn't be made, if the API didn't say why. */
  failed: string
}

export type ChangeReviewProps = {
  preview: ChangePreview<unknown>
  /** What the change does, once counted: the first line, then notes on it. */
  summary: string[]
  /** The button that makes it, when there's anything to change. */
  confirm?: { label: string; danger?: boolean }
  saving: boolean
  /** Why the change couldn't be made, when it couldn't. */
  failure?: string
  onRetry: VoidFunction
  onConfirm: VoidFunction
  onBack: VoidFunction
  onCancel: VoidFunction
}
