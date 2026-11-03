import { useEffect, useId, useRef } from 'react'
import { RotateCcw } from 'lucide-react'
import { keptNote, summaryOf } from './utils'
import { Alert, Button, CircularLoader, ModalFooter } from '@/components/common'
import type { RelabelSummaryProps } from './types'

/**
 * The last step: how many recipes the change makes, and how many keep their
 * labels as the person can't edit them, to confirm. Nothing changes until
 * it's confirmed, and there's nothing to confirm when no recipe would.
 */
export function RelabelSummary({
  change,
  preview,
  saving,
  failure,
  onRetry,
  onConfirm,
  onBack,
  onCancel,
}: Readonly<RelabelSummaryProps>) {
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const removing = change.to === undefined
  const counts = preview.status === 'ready' ? preview.counts : undefined
  const kept = counts ? keptNote(counts.kept) : ''

  // The step's heading takes focus, rather than the button that confirms,
  // so the summary is heard before anything's changed
  useEffect(() => heading.current?.focus(), [])

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-3'>
      <h2
        ref={heading}
        id={headingId}
        tabIndex={-1}
        className='font-display text-xl outline-none'
      >
        Confirm the change
      </h2>
      {preview.status === 'loading' && (
        <div className='py-6'>
          <CircularLoader label='Counting the recipes' />
        </div>
      )}
      <div aria-live='polite' className='flex flex-col gap-2 wrap-anywhere'>
        {counts && <p>{summaryOf(change, counts.changed)}</p>}
        {kept && <p className='text-sm text-text-secondary'>{kept}</p>}
      </div>
      {preview.status === 'failed' && (
        <Alert
          tone='error'
          action={
            <Button
              variant='secondary'
              icon={RotateCcw}
              onClick={() => {
                // The button goes as it counts again, so focus stays here
                heading.current?.focus()
                onRetry()
              }}
            >
              Try again
            </Button>
          }
        >
          {preview.message}
        </Alert>
      )}
      {failure && <Alert tone='error'>{failure}</Alert>}
      <ModalFooter>
        <Button variant='secondary' disabled={saving} onClick={onBack}>
          Back
        </Button>
        <Button variant='secondary' disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
        {counts && counts.changed > 0 && (
          <Button
            variant={removing ? 'danger' : 'primary'}
            loading={saving}
            onClick={onConfirm}
          >
            {removing ? 'Remove labels' : 'Change labels'}
          </Button>
        )}
      </ModalFooter>
    </section>
  )
}
