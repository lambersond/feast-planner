'use client'

import {
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { X } from 'lucide-react'
import { IconButton } from '../button'
import { cx } from '@/utils/cx'
import type { ModalProps, ModalSize } from './types'

const LAYOUTS: Record<ModalSize, string> = {
  sm: 'm-auto h-fit max-h-[85dvh] w-[calc(100%-2rem)] max-w-md rounded-2xl border',
  md: 'm-0 h-dvh max-h-none w-full max-w-none md:m-auto md:h-fit md:max-h-[85dvh] md:w-[calc(100%-4rem)] md:max-w-2xl md:rounded-2xl md:border',
  lg: 'm-0 h-dvh max-h-none w-full max-w-none md:m-auto md:h-fit md:max-h-[85dvh] md:w-[calc(100%-4rem)] md:max-w-3xl md:rounded-2xl md:border',
}

/**
 * A modal dialog built on `<dialog>`, which keeps focus inside it, hides the
 * page from screen readers and closes on Escape.
 */
export function Modal({ isOpen = false, ...props }: Readonly<ModalProps>) {
  return isOpen ? <OpenModal {...props} /> : undefined
}

function OpenModal({
  title,
  description,
  children,
  onClose,
  size = 'md',
  closeOnBackdropClick = true,
}: Readonly<Omit<ModalProps, 'isOpen'>>) {
  const ref = useRef<HTMLDialogElement>(null)
  const pressedBackdrop = useRef(false)
  const unmounting = useRef(false)
  const focusedInside = useRef<Element>(undefined)
  const [ready, setReady] = useState(false)
  const [reopened, setReopened] = useState(0)
  const id = useId()

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return

    const opener = document.activeElement
    unmounting.current = false
    dialog.showModal()
    // In development, Strict Mode closes and reopens the dialog right away.
    // Put focus back where it was inside it.
    if (focusedInside.current instanceof HTMLElement) {
      focusedInside.current.focus()
    }
    // The content renders once the dialog is open, so `autoFocus` works
    setReady(true)

    return () => {
      const active = document.activeElement
      focusedInside.current =
        active && dialog.contains(active) ? active : undefined
      unmounting.current = true
      dialog.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  // The browser closed the dialog, but its owner kept it, e.g. while saving
  useLayoutEffect(() => {
    const dialog = ref.current
    if (reopened > 0 && dialog && !dialog.open) dialog.showModal()
  }, [reopened])

  // Escape: let the owner decide, so the dialog closes through state
  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault()
    onClose?.()
  }

  // Closed by the browser anyway, e.g. Escape pressed twice in a row. The
  // event arrives late, so ignore it once the dialog has reopened.
  const onNativeClose = () => {
    if (unmounting.current || ref.current?.open) return
    onClose?.()
    // Shows it again if the owner doesn't close it
    setReopened(count => count + 1)
  }

  // A press that starts and ends outside the panel. Starting inside, e.g.
  // selecting text and letting go outside, doesn't count.
  const onPointerDown = (event: PointerEvent<HTMLDialogElement>) => {
    pressedBackdrop.current = event.target === event.currentTarget
  }

  const onClick = (event: MouseEvent<HTMLDialogElement>) => {
    const outside = event.target === event.currentTarget
    if (closeOnBackdropClick && outside && pressedBackdrop.current) onClose?.()
    pressedBackdrop.current = false
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onCancel={onCancel}
      onClose={onNativeClose}
      onPointerDown={onPointerDown}
      onClick={onClick}
      className={cx(
        'overflow-hidden border-slate-700 bg-slate-800 p-0 text-slate-100 shadow-2xl open:flex open:flex-col',
        'transition-[opacity,translate] duration-200 ease-out starting:opacity-0 motion-safe:starting:translate-y-3',
        'backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm',
        LAYOUTS[size],
      )}
    >
      <header className='flex shrink-0 items-start justify-between gap-4 border-b border-slate-700 py-3 pr-3 pl-5'>
        <div className='min-w-0 py-1'>
          <h2 id={`${id}-title`} className='text-lg font-semibold'>
            {title}
          </h2>
          {description && (
            <p
              id={`${id}-description`}
              className='mt-0.5 text-sm text-slate-400'
            >
              {description}
            </p>
          )}
        </div>
        <IconButton label='Close' icon={X} onClick={onClose} />
      </header>
      <div className='min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-5'>
        {ready && children}
      </div>
    </dialog>
  )
}
