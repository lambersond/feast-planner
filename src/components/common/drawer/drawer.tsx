'use client'

import { useId } from 'react'
import { X } from 'lucide-react'
import { IconButton } from '../button'
import { useModalFocus } from '../modal-focus/use-modal-focus'
import type { DrawerProps } from './types'

/**
 * A panel that slides in from the right over the page, as wide as a phone's
 * screen, and 480 px at most on a computer, named by its title. Focus moves
 * in and stays in until it closes, by its Close button, Escape or a tap
 * beside it, and then goes back to what opened it. It slides in, unless the
 * person's asked for less motion, and goes at once.
 */
export function Drawer({ isOpen, ...props }: Readonly<DrawerProps>) {
  if (!isOpen) return

  return <OpenDrawer {...props} />
}

function OpenDrawer({
  title,
  onClose,
  children,
}: Readonly<Omit<DrawerProps, 'isOpen'>>) {
  const id = useId()
  const titleId = `${id}-title`
  const panelRef = useModalFocus(id, onClose)

  // Printed while it's open, the page prints without it over it
  return (
    <div className='fixed inset-0 z-1200 flex justify-end print:hidden'>
      <summary
        className='absolute inset-0 bg-scrim opacity-75 transition-opacity duration-200 ease-out starting:opacity-0 motion-reduce:transition-none'
        data-testid='drawer__backdrop'
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role='dialog'
        aria-modal='true'
        aria-labelledby={titleId}
        tabIndex={-1}
        className='relative flex h-full w-full max-w-120 flex-col border-l border-border-light bg-card shadow-lg outline-none transition-transform duration-200 ease-out starting:translate-x-full motion-reduce:transition-none'
      >
        <div className='flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-border-light py-1.5 pr-1.5 pl-4 sm:min-h-16 sm:py-2.5 sm:pr-3 sm:pl-6'>
          <h2
            id={titleId}
            className='min-w-0 font-display text-2xl leading-tight'
          >
            {title}
          </h2>
          {/* 44 px to tap, the smallest comfortable size */}
          <IconButton
            icon={X}
            onClick={onClose}
            size='lg'
            label='Close'
            className='min-h-11 min-w-11 shrink-0 justify-center'
          />
        </div>
        {/* Scrolling past its ends stays in it, and the page behind stays
            still, as globals.css keeps it while a dialog's open */}
        <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-6'>
          {children}
        </div>
      </div>
    </div>
  )
}
