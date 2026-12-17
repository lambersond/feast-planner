import { useId } from 'react'
import { Check, Copy } from 'lucide-react'
import { NOTE_COPIED } from './constants'
import { CopyBox } from './copy-box'
import { useCopyText } from './use-copy-text'
import { Alert, Button } from '@/components/common'
import type { NoteAlertProps } from './types'

/**
 * Why a paste wasn't read as it is, with a message for the person's
 * assistant to copy, when one helps. Once it's copied the paste box is
 * emptied, ready for the assistant's new answer. When the browser won't
 * let it be copied, it's shown under the alert to copy by hand.
 */
export function NoteAlert({
  title,
  children,
  note,
  onNoteCopied,
  actions,
  after,
}: Readonly<NoteAlertProps>) {
  const noteId = useId()
  const { state, copy } = useCopyText()

  const copyNote = async () => {
    if (note && (await copy(note))) onNoteCopied()
  }

  const hasActions = Boolean(note || actions)

  return (
    <div className='flex flex-col gap-2'>
      <Alert
        tone='warning'
        title={title}
        action={
          hasActions && (
            <div className='flex flex-wrap gap-2'>
              {actions}
              {note && (
                <Button
                  variant='secondary'
                  size='sm'
                  icon={state === 'copied' ? Check : Copy}
                  onClick={copyNote}
                  className='min-h-11'
                >
                  Copy a message for your assistant
                </Button>
              )}
            </div>
          )
        }
      >
        {children}
      </Alert>
      {/* Kept in the page while empty, so it's said once it says something */}
      <p role='status' className='text-sm text-text-secondary empty:sr-only'>
        {state === 'copied' ? NOTE_COPIED : ''}
      </p>
      {note && state === 'failed' && (
        <CopyBox name={noteId} label='Message for your assistant' text={note} />
      )}
      {after}
    </div>
  )
}
