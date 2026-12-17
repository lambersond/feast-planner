import { PencilLine } from 'lucide-react'
import { NoteAlert } from './note-alert'
import { missingAmountsWords } from './paste-reader/messages'
import { Button } from '@/components/common'
import type { MissingAmountsProps } from './types'

/**
 * The ingredients of a pasted recipe that have no amount, which each need
 * one before it's saved: added in the review, or by the assistant, with a
 * message naming them all.
 */
export function MissingAmounts({
  reading,
  onAddAmounts,
  onNoteCopied,
}: Readonly<MissingAmountsProps>) {
  const { title, body, note } = missingAmountsWords(
    reading.missingAmounts,
    reading.usedFormat,
  )

  return (
    <NoteAlert
      title={title}
      note={note}
      onNoteCopied={onNoteCopied}
      actions={
        <Button
          variant='secondary'
          size='sm'
          icon={PencilLine}
          onClick={onAddAmounts}
          className='min-h-11'
        >
          Add amounts myself
        </Button>
      }
    >
      <p>{body}</p>
    </NoteAlert>
  )
}
