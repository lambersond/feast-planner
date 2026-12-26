import { useId } from 'react'
import { Plus, Undo2 } from 'lucide-react'
import { useAddToPantry } from './use-add-to-pantry'
import { Alert, Button, Input } from '@/components/common'
import type { AddToPantryProps } from './types'

/**
 * Adds things to the pantry, typed, one or several at once, and says what
 * was last done to it, with Undo once something's taken out.
 */
export function AddToPantry({
  fieldRef,
  status,
  error,
  onUndo,
  undoing,
  onAdd,
}: Readonly<AddToPantryProps>) {
  const fieldId = useId()
  const { text, names, saving, onChange, add } = useAddToPantry({
    fieldRef,
    onAdd,
  })

  return (
    <div className='flex flex-col gap-2'>
      <form onSubmit={add} noValidate className='flex items-end gap-2'>
        <Input
          ref={fieldRef}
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
      <div
        role='status'
        className='flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary wrap-anywhere'
      >
        {status && <p>{status}</p>}
        {onUndo && (
          <Button
            variant='secondary'
            icon={Undo2}
            loading={undoing}
            onClick={onUndo}
          >
            Undo
          </Button>
        )}
      </div>
      {error && <Alert tone='error'>{error}</Alert>}
    </div>
  )
}
