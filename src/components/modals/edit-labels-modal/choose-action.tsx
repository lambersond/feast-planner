import { useEffect, useId, useRef } from 'react'
import { labelsPhrase } from '../utils'
import { Button, Input, ModalFooter } from '@/components/common'
import type { ChooseActionProps } from './types'

const OPTION =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 font-semibold transition-colors hover:bg-hover'
const RADIO = 'size-5 shrink-0 cursor-pointer accent-primary'

/**
 * The second step: what to do with the labels picked, changing them to
 * another label, one there is or a new one, or removing them from recipes.
 */
export function ChooseAction({
  picked,
  others,
  action,
  target,
  problem,
  onAction,
  onTarget,
  onNext,
  onBack,
}: Readonly<ChooseActionProps>) {
  const id = useId()
  const headingId = `${id}-heading`
  const field = useRef<HTMLInputElement>(null)

  // What's wrong with the label to change them to describes its box, and is
  // heard as focus moves there, rather than staying on Next
  useEffect(() => {
    if (problem) field.current?.focus()
  }, [problem])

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
      <h2 id={headingId} className='font-display text-xl'>
        What to do
      </h2>
      <fieldset className='flex flex-col gap-1'>
        <legend className='mb-2 text-sm text-text-secondary wrap-anywhere'>
          {`With ${labelsPhrase(picked)}`}
        </legend>
        <label className={OPTION}>
          <input
            type='radio'
            name={`${id}-action`}
            checked={action === 'change'}
            onChange={() => onAction('change')}
            // The step's first control, as the step shows
            autoFocus={action === 'change'}
            className={RADIO}
          />
          Change to
        </label>
        {action === 'change' && (
          <div className='pb-2 pl-10'>
            <Input
              ref={field}
              name={`${id}-to`}
              type='text'
              aria-label='Label to change them to'
              list={`${id}-labels`}
              value={target}
              onChange={event => onTarget(event.target.value)}
              placeholder='Pick a label or type a new one'
              autoComplete='off'
              autoCapitalize='none'
              enterKeyHint='next'
              error={problem}
              className='h-11'
            />
            <datalist id={`${id}-labels`}>
              {others.map(label => (
                <option key={label} value={label} />
              ))}
            </datalist>
          </div>
        )}
        <label className={OPTION}>
          <input
            type='radio'
            name={`${id}-action`}
            checked={action === 'remove'}
            onChange={() => onAction('remove')}
            autoFocus={action === 'remove'}
            className={RADIO}
          />
          Remove from recipes
        </label>
      </fieldset>
      <ModalFooter>
        <Button variant='secondary' onClick={onBack}>
          Back
        </Button>
        <Button type='submit'>Next</Button>
      </ModalFooter>
    </form>
  )
}
