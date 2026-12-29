import { type KeyboardEvent, useId, useState } from 'react'
import { Plus } from 'lucide-react'
import { useAddOnSave } from './pending-lines'
import { Button } from '@/components/common/button'
import { TextArea } from '@/components/common/textarea'
import type { SeveralPanelProps } from './types'

// Opened in place of the buttons, to type or paste a list into
export function SeveralPanel({
  many,
  label,
  placeholder,
  onAdd,
  onCancel,
}: Readonly<SeveralPanelProps>) {
  const id = useId()
  const [text, setText] = useState('')

  // Saving the recipe adds what's typed here first, so it isn't lost, as
  // the tags field does with a tag typed but not entered
  useAddOnSave(text.trim() ? () => onAdd(text) : undefined)

  // Escape closes the panel, not the whole recipe
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    onCancel()
  }

  return (
    <div
      onKeyDown={onKeyDown}
      className='flex flex-col gap-2 rounded-xl border border-border-light p-3'
    >
      <TextArea
        name={id}
        label={label}
        placeholder={placeholder}
        autoFocus
        // Where focus goes once the list's last row is removed, as the Add
        // button this is open in place of isn't there
        data-list-add
        rows={5}
        value={text}
        onChange={event => setText(event.target.value)}
        hideError
        className='max-h-80 min-h-32 field-sizing-content'
      />
      <div className='flex justify-end gap-2'>
        <Button
          variant='secondary'
          size='sm'
          // Not to be mistaken for the form's own Cancel
          aria-label={`Cancel adding ${many}`}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          size='sm'
          icon={Plus}
          aria-label={`Add ${many}`}
          disabled={!text.trim()}
          onClick={() => onAdd(text)}
        >
          Add
        </Button>
      </div>
    </div>
  )
}
