import { Undo2 } from 'lucide-react'
import { useAutoClear } from './use-auto-clear'
import { Alert, Button } from '@/components/common'
import type { UndoAlertProps } from './types'

/**
 * Says what was just done, with Undo while it can be put back. Given
 * `onClear`, it clears once it's shown long enough, unless a pointer is on
 * it or its Undo was pressed.
 */
export function UndoAlert({
  done,
  undoing,
  undoRef,
  onUndo,
  onClear,
}: Readonly<UndoAlertProps>) {
  const { hold, onPointerEnter, onPointerLeave } = useAutoClear(done, onClear)

  // Once pressed, the message stays, even when Undo fails, so it can be
  // tried again
  const undo = () => {
    hold()
    onUndo?.()
  }

  return (
    <div onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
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
              onClick={undo}
            >
              Undo
            </Button>
          )
        }
      >
        {done.message}
      </Alert>
    </div>
  )
}
