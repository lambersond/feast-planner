'use client'

import { useRef, useEffect, useId, useState } from 'react'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { IconButton } from '../button'
import type { ModalProps } from './types'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

// Open modals, newest last, so Escape only closes the one on top
const openModals: string[] = []

// Tab and Shift+Tab cycle through the modal instead of the page behind. Focus
// that fell out, say because the button that had it went away, comes back in.
function keepFocusInside(panel: HTMLElement, event: KeyboardEvent) {
  const focusable = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)]
  const first = focusable[0]
  const last = focusable.at(-1)
  const active = document.activeElement

  if (!first || !last) {
    event.preventDefault()
  } else if (!panel.contains(active)) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
  } else if (event.shiftKey && (active === first || active === panel)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}

export function Modal({ isOpen, ...props }: Readonly<ModalProps>) {
  if (!isOpen) return

  return <OpenModal {...props} />
}

function OpenModal({
  children,
  headerClassName = '',
  onClose,
  title,
  subtitle,
  width = '',
  fullHeight = false,
  fullScreen = false,
  disableContainerStyles = false,
  containerClassName = '',
  closeOnBackdropClick = true,
}: Readonly<Omit<ModalProps, 'isOpen'>>) {
  const id = useId()
  const headerRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [headerHeight, setHeaderHeight] = useState(52)
  // Read on the first render, before anything inside the modal takes focus
  const [opener] = useState(() =>
    typeof document === 'undefined' ? undefined : document.activeElement,
  )

  useEffect(() => {
    if (!headerRef.current) return

    const updateHeaderHeight = () => {
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight)
      }
    }

    updateHeaderHeight()

    const resizeObserver = new ResizeObserver(updateHeaderHeight)
    resizeObserver.observe(headerRef.current)

    return () => {
      resizeObserver.disconnect()
    }
  }, [headerClassName])

  // Focus moves into the modal, and back to what opened it on close
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    openModals.push(id)
    if (!panel.contains(document.activeElement)) panel.focus()

    return () => {
      const index = openModals.lastIndexOf(id)
      if (index !== -1) openModals.splice(index, 1)
      // Strict Mode reruns effects with the modal still on the page
      if (!panel.isConnected && opener instanceof HTMLElement) opener.focus()
    }
  }, [id, opener])

  // The modal on top handles Escape, unless something inside used it, and
  // Tab. Listening on the document catches keys pressed when focus fell out.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const panel = panelRef.current
      if (!panel || openModals.at(-1) !== id) return

      if (event.key === 'Tab') keepFocusInside(panel, event)
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      onClose()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [id, onClose])

  const headerClassNames = clsx(
    'flex justify-between items-center p-3',
    headerClassName,
  )

  return (
    <div className='fixed inset-0 flex items-center justify-center z-1200'>
      <summary
        className='absolute inset-0 bg-black opacity-75'
        data-testid='modal__backdrop'
        onClick={closeOnBackdropClick ? onClose : undefined}
      />
      <div
        ref={panelRef}
        role='dialog'
        aria-modal='true'
        aria-labelledby={`${id}-title`}
        aria-describedby={subtitle ? `${id}-subtitle` : undefined}
        tabIndex={-1}
        data-testid='modal'
        className={clsx(
          'relative bg-paper z-1500 overflow-hidden shadow-lg h-full sm:rounded-none outline-none',
          {
            'sm:rounded-xl max-w-2xl min-w-full sm:min-w-sm sm:w-auto':
              !fullScreen,
            'min-w-full w-full min-h-full': fullScreen,
            'w-sm md:w-md': !fullScreen,
            'sm:h-fit': !fullHeight,
          },
          width,
        )}
      >
        <div className={headerClassNames} ref={headerRef}>
          <div>
            <p
              id={`${id}-title`}
              className='text-2xl font-bold text-text-primary'
            >
              {title}
            </p>
            {subtitle && <div id={`${id}-subtitle`}>{subtitle}</div>}
          </div>
          <IconButton icon={X} onClick={onClose} size='lg' label='Close' />
        </div>
        <div
          style={{
            // dvh: the part of the screen phone browser toolbars leave free
            maxHeight: `calc(100dvh - ${headerHeight}px)`,
            height: fullScreen ? `calc(100dvh - ${headerHeight}px)` : 'auto',
          }}
          className={clsx(
            {
              'overflow-y-auto p-3 h-full md:h-unset': !disableContainerStyles,
            },
            containerClassName,
          )}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
