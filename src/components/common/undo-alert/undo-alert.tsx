import { Undo2 } from 'lucide-react'
import { Alert } from '../alert'
import { Button } from '../button'
import type { UndoAlertProps } from './types'

/**
 * Says what was just done, with Undo while it can be put back. It's on the
 * page even with nothing to say, out of the way, so each message, the
 * first and those after one that cleared, is said as a change to it and
 * reliably announced.
 */
export function UndoAlert({
  message,
  undoing,
  undoRef,
  onUndo,
  onPointerOver,
  onPointerLeave,
}: Readonly<UndoAlertProps>) {
  return (
    // Out of the page's flow while empty, so it adds no gap
    <div
      role='status'
      className='empty:absolute'
      onPointerOver={onPointerOver}
      onPointerLeave={onPointerLeave}
    >
      {message && (
        <Alert
          tone='success'
          live={false}
          action={
            onUndo && (
              <Button
                ref={undoRef}
                variant='secondary'
                size='sm'
                icon={Undo2}
                loading={undoing}
                onClick={onUndo}
              >
                Undo
              </Button>
            )
          }
        >
          {message}
        </Alert>
      )}
    </div>
  )
}
