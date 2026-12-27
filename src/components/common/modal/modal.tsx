'use client'

import { useId } from 'react'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { IconButton } from '../button'
import { useModalFocus } from '../modal-focus/use-modal-focus'
import type { ModalProps } from './types'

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
  const panelRef = useModalFocus(id, onClose)

  // A gap keeps a long title off the close button
  const headerClassNames = clsx(
    'flex shrink-0 justify-between items-center gap-3 p-3',
    headerClassName,
  )

  // Printed while it's open, the page prints without it over it
  return (
    <div className='fixed inset-0 flex items-center justify-center z-1200 print:hidden'>
      <summary
        className='absolute inset-0 bg-scrim opacity-75'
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
        // A column as tall as the space it's in at most, so the content
        // scrolls in what the header leaves, sized by the layout alone rather
        // than by measuring the header
        className={clsx(
          'relative flex flex-col max-h-full bg-paper z-1500 overflow-hidden shadow-lg h-full sm:rounded-none outline-none',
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
        <div className={headerClassNames}>
          <div>
            <p
              id={`${id}-title`}
              className='text-2xl font-bold text-text-primary'
            >
              {title}
            </p>
            {subtitle && <div id={`${id}-subtitle`}>{subtitle}</div>}
          </div>
          {/* 44 px to tap, the smallest comfortable size, with the icon where
              it was: the margins give back what the larger target takes, so
              the header keeps its height */}
          <IconButton
            icon={X}
            onClick={onClose}
            size='lg'
            label='Close'
            className='-my-1.5 -mr-1.5 min-h-11 min-w-11 shrink-0 justify-center'
          />
        </div>
        {/* Scrolling past its ends stays in it, with no pull to refresh or
            bounce of the page, which globals.css already keeps still while
            a modal's open */}
        <div
          className={clsx(
            'min-h-0 flex-auto',
            {
              'overflow-y-auto overscroll-contain p-3': !disableContainerStyles,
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
