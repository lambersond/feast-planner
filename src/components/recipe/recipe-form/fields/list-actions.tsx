import { useRef, useState } from 'react'
import { Heading, ListPlus, Plus } from 'lucide-react'
import { flushSync } from 'react-dom'
import { SeveralPanel } from './several-panel'
import { Button } from '@/components/common/button'
import type { ListActionsProps } from './types'

/**
 * The buttons under an ingredient or step list, after a visible "Add": one
 * row, several typed or pasted one a line, or a section, under a heading.
 * Each is named in full, like "Add several ingredients", as "Add" is only
 * shown once.
 */
export function ListActions({
  noun,
  oneLabel,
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
        // Each button 44px tall, as they're tapped again and again while
        // typing a recipe
        <div className='flex flex-wrap items-center gap-0.5'>
          <span
            aria-hidden
            className='mr-1 text-sm font-semibold text-text-secondary'
          >
            Add
          </span>
          <Button
            variant='ghost'
            size='sm'
            icon={Plus}
            className='min-h-11'
            aria-label={`Add ${noun.one}`}
            // Where focus goes once the list's last row is removed
            data-list-add
            onClick={onAdd}
          >
            {oneLabel}
          </Button>
          <Button
            ref={opener}
            variant='ghost'
            size='sm'
            icon={ListPlus}
            className='min-h-11'
            // One under each list
            aria-label={`Add several ${noun.many}`}
            onClick={() => setOpen(true)}
          >
            Several
          </Button>
          {onAddSection && (
            <Button
              variant='ghost'
              size='sm'
              icon={Heading}
              className='min-h-11'
              aria-label={`Add section to ${noun.many}`}
              onClick={onAddSection}
            >
              Section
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
