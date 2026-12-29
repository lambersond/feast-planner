import { useRef, useState } from 'react'
import { Heading, ListPlus, Plus } from 'lucide-react'
import { flushSync } from 'react-dom'
import { SeveralPanel } from './several-panel'
import { Button } from '@/components/common/button'
import type { ListActionsProps } from './types'

/**
 * The buttons under an ingredient or step list: add one row, several typed
 * or pasted one a line, or a section, under a heading.
 */
export function ListActions({
  noun,
  addLabel,
  onAdd,
  severalLabel,
  severalPlaceholder,
  onAddSeveral,
  onAddSection,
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
          <Button
            variant='ghost'
            size='sm'
            icon={Plus}
            // Where focus goes once the list's last row is removed
            data-list-add
            onClick={onAdd}
          >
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
          {onAddSection && (
            <Button
              variant='ghost'
              size='sm'
              icon={Heading}
              aria-label={`Add section to ${noun.many}`}
              onClick={onAddSection}
            >
              Add section
            </Button>
          )}
        </div>
      )}
      <p role='status' className='text-sm text-text-secondary'>
        {/* A new node for each add, so the same message is announced again */}
        {status.message && <span key={status.key}>{status.message}</span>}
      </p>
    </div>
  )
}
