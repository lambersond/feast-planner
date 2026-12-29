import { Undo2 } from 'lucide-react'
import Link from 'next/link'
import { Alert } from '../alert'
import { Button, buttonStyles } from '../button'
import type { UndoAlertProps } from './types'

/**
 * Says what was just done, with Undo while it can be put back, or else a
 * link to where to go next, when there is one. It's on the page even with
 * nothing to say, out of the way, so each message, the first and those
 * after one that cleared, is said as a change to it and reliably announced.
 */
export function UndoAlert({
  message,
  undoing,
  undoRef,
  onUndo,
  link,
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
            onUndo ? (
              <Button
                ref={undoRef}
                variant='secondary'
                icon={Undo2}
                loading={undoing}
                onClick={onUndo}
              >
                Undo
              </Button>
            ) : (
              link && (
                <Link
                  href={link.href}
                  className={buttonStyles({ variant: 'secondary' })}
                >
                  {link.label}
                </Link>
              )
            )
          }
        >
          {message}
        </Alert>
      )}
    </div>
  )
}
