import { ChangeReview } from '../change-review'
import { addSummary } from './utils'
import type { AddSummaryProps } from './types'

const CONFIRM = { label: 'Add labels' }

/**
 * The last step: how many recipes get the labels, and notes on those that
 * don't get them all, to confirm.
 */
export function AddSummary({
  change,
  preview,
  ...review
}: Readonly<AddSummaryProps>) {
  const counts = preview.status === 'ready' ? preview.counts : undefined
  const summary = counts ? addSummary(change.add, counts) : []
  const changes = counts !== undefined && counts.changed > 0

  return (
    <ChangeReview
      preview={preview}
      summary={summary}
      confirm={changes ? CONFIRM : undefined}
      {...review}
    />
  )
}
