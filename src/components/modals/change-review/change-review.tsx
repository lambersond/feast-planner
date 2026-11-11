import { useEffect, useId, useRef } from 'react'
import { RotateCcw } from 'lucide-react'
import { Alert, Button, CircularLoader, ModalFooter } from '@/components/common'
import type { ChangeReviewProps } from './types'

/**
 * The last step of a change to many recipes: what it does, as the server
 * counts it, to confirm. Nothing changes until it's confirmed, and there's
 * nothing to confirm when no recipe would.
 */
export function ChangeReview({
  preview,
  summary,
  confirm,
  saving,
  failure,
  onRetry,
  onConfirm,
  onBack,
  onCancel,
}: Readonly<ChangeReviewProps>) {
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [said, ...notes] = summary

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
        {said && <p>{said}</p>}
        {notes.map(note => (
          <p key={note} className='text-sm text-text-secondary'>
            {note}
          </p>
        ))}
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
        {confirm && (
          <Button
            variant={confirm.danger ? 'danger' : 'primary'}
            loading={saving}
            onClick={onConfirm}
          >
            {confirm.label}
          </Button>
        )}
      </ModalFooter>
    </section>
  )
}
