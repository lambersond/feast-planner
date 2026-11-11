import { ChangeReview } from '../change-review'
import { keptNote, summaryOf } from './utils'
import type { RelabelSummaryProps } from './types'

/**
 * The last step: how many recipes the change makes, and how many keep their
 * labels as the person can't edit them, to confirm, with a button that
 * warns when it removes them.
 */
export function RelabelSummary({
  change,
  preview,
  ...review
}: Readonly<RelabelSummaryProps>) {
  const removing = change.to === undefined
  const counts = preview.status === 'ready' ? preview.counts : undefined
  const summary = counts
    ? [summaryOf(change, counts.changed), keptNote(counts.kept)]
    : []
  const confirm =
    counts && counts.changed > 0
      ? {
          label: removing ? 'Remove labels' : 'Change labels',
          danger: removing,
        }
      : undefined

  return (
    <ChangeReview
      preview={preview}
      summary={summary.filter(Boolean)}
      confirm={confirm}
      {...review}
    />
  )
}
