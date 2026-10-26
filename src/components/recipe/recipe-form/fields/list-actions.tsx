import { type KeyboardEvent, useId, useRef, useState } from 'react'
import { ListPlus, Plus } from 'lucide-react'
import { flushSync } from 'react-dom'
import { useAddOnSave } from './pending-lines'
import { Button } from '@/components/common/button'
import { TextArea } from '@/components/common/textarea'
import type { ListNoun, ListStatus } from './use-list-rows'

type ListActionsProps = {
  /** What the list holds, which names its buttons for screen readers. */
  noun: ListNoun
  /** The button that adds one row, like "Add ingredient". */
  addLabel: string
  onAdd: VoidFunction
  /** What to type in the box for several, like "One ingredient per line". */
  severalLabel: string
  severalPlaceholder: string
  /** Adds the rows typed or pasted in, returning how many were added. */
  onAddSeveral: (text: string) => number
  status: ListStatus
}

type SeveralPanelProps = {
  /** What the list holds, like "ingredients". */
  many: string
  label: string
  placeholder: string
  onAdd: (text: string) => void
  onCancel: VoidFunction
}

// Opened in place of the buttons, to type or paste a list into
function SeveralPanel({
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

/**
 * The buttons under an ingredient or step list: add one row, or several
 * typed or pasted one a line.
 */
export function ListActions({
  noun,
  addLabel,
  onAdd,
  severalLabel,
  severalPlaceholder,
  onAddSeveral,
  status,
}: Readonly<ListActionsProps>) {
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)

  // Back to the button that opened it, once it's there again
  const close = () => {
    flushSync(() => setOpen(false))
    opener.current?.focus()
  }

  // Focus is on the first row added, if any were
  const add = (text: string) => {
    if (onAddSeveral(text) > 0) setOpen(false)
    else close()
  }

  return (
    <div>
      {open ? (
        <SeveralPanel
          many={noun.many}
          label={severalLabel}
          placeholder={severalPlaceholder}
          onAdd={add}
          onCancel={close}
        />
      ) : (
        <div className='-ml-3 flex flex-wrap'>
          <Button variant='ghost' size='sm' icon={Plus} onClick={onAdd}>
            {addLabel}
          </Button>
          <Button
            ref={opener}
            variant='ghost'
            size='sm'
            icon={ListPlus}
            // One under each list
            aria-label={`Add several ${noun.many}`}
            onClick={() => setOpen(true)}
          >
            Add several
          </Button>
        </div>
      )}
      <p role='status' className='text-sm text-text-secondary'>
        {/* A new node for each add, so the same message is announced again */}
        {status.message && <span key={status.key}>{status.message}</span>}
      </p>
    </div>
  )
}
