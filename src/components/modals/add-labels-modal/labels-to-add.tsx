import { useEffect, useId, useRef } from 'react'
import { recipesPhrase } from '../utils'
import { Button, ModalFooter, TagInput } from '@/components/common'
import type { LabelsToAddProps } from './types'

/**
 * The first step: the labels to add, as chips, picked from those in the
 * library or typed new.
 */
export function LabelsToAdd({
  count,
  labels,
  added,
  problem,
  onChange,
  onNext,
  onCancel,
}: Readonly<LabelsToAddProps>) {
  const headingId = useId()
  const field = useRef<HTMLInputElement>(null)

  // The step's only field takes focus, and again with what's wrong with it,
  // which describes it, so that's heard rather than staying on Next
  useEffect(() => field.current?.focus(), [problem])

  return (
    <form
      aria-labelledby={headingId}
      noValidate
      onSubmit={event => {
        event.preventDefault()
        onNext()
      }}
      className='flex flex-col gap-3'
    >
      <div>
        <h2 id={headingId} className='font-display text-xl'>
          Labels to add
        </h2>
        <p className='text-sm text-text-secondary'>
          {`To ${recipesPhrase(count)}, after the labels each has.`}
        </p>
      </div>
      {/* Room under the field for its suggestions, which open over what's
          below it as it takes focus, so the dialog never cuts them off and
          they never cover its buttons */}
      <div className='pb-44'>
        <TagInput
          label='Labels'
          value={added}
          onChange={onChange}
          suggestions={labels}
          inputRef={field}
          error={problem}
          placeholder='Pick a label or type a new one'
          hint='Press Enter after each one.'
        />
      </div>
      <ModalFooter>
        <Button variant='secondary' onClick={onCancel}>
          Cancel
        </Button>
        <Button type='submit'>Next</Button>
      </ModalFooter>
    </form>
  )
}
