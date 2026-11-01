import { Undo2 } from 'lucide-react'
import { Alert, Button } from '@/components/common'
import type { UndoAlertProps } from './types'

/** Says what was just done, with Undo while it can be put back. */
export function UndoAlert({
  message,
  undoing,
  undoRef,
  onUndo,
}: Readonly<UndoAlertProps>) {
  return (
    <Alert
      tone='success'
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
  )
}
