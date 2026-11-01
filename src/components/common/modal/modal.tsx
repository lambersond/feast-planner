'use client'

import { useId } from 'react'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { IconButton } from '../button'
import { useHeaderHeight } from './use-header-height'
import { useModalFocus } from './use-modal-focus'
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
  const { headerRef, headerHeight } = useHeaderHeight(headerClassName)
  const panelRef = useModalFocus(id, onClose)

  const headerClassNames = clsx(
    'flex justify-between items-center p-3',
    headerClassName,
  )

  return (
    <div className='fixed inset-0 flex items-center justify-center z-1200'>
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
