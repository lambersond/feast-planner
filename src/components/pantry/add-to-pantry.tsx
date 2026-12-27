import { useId } from 'react'
import { Plus } from 'lucide-react'
import { useAddToPantry } from './use-add-to-pantry'
import { Alert, Button, DictateButton, Input } from '@/components/common'
import type { AddToPantryProps } from './types'

/**
 * Adds things to the pantry, typed or said, one or several at once, and says
 * what the last add did, or why it couldn't be done.
 */
export function AddToPantry(props: Readonly<AddToPantryProps>) {
  const fieldId = useId()
  const {
    text,
    names,
    saving,
    status,
    error,
    supported,
    listening,
    microphone,
    dictate,
    onChange,
    add,
  } = useAddToPantry(props)

  return (
    <div className='flex flex-col gap-2'>
      <form onSubmit={add} noValidate className='flex items-end gap-2'>
        <Input
          ref={props.fieldRef}
          name={fieldId}
          label='Add what you have'
          type='text'
          enterKeyHint='done'
          autoComplete='off'
          autoCapitalize='sentences'
          placeholder='Rice, olive oil, cumin'
          value={text}
          onChange={onChange}
          hideError
          containerClassName='min-w-0 flex-1'
          className='h-11'
        />
        {supported && (
          <DictateButton
            ref={microphone}
            listening={listening}
            disabled={saving}
            onClick={dictate}
          />
        )}
        <Button
          type='submit'
          icon={Plus}
          loading={saving}
          disabled={names.length === 0}
        >
          Add
        </Button>
      </form>
      {/* Always on the page, so each thing said in it is announced */}
      <p role='status' className='text-sm text-text-secondary wrap-anywhere'>
        {status}
      </p>
      {error && <Alert tone='error'>{error}</Alert>}
    </div>
  )
}
