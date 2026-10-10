'use client'

import { useRef, useState } from 'react'
import clsx from 'clsx'
import { Tooltip } from '../tooltip'
import type { IconButtonProps } from './types'

export function IconButton({
  icon: Icon,
  actionIcon: ActionIcon,
  onClick,
  tooltip,
  label,
  disabled = false,
  size = 'md',
  intent = 'normal',
  className,
}: Readonly<IconButtonProps>) {
  const timerRef = useRef<NodeJS.Timeout | undefined>(undefined)
  const [loadingState, setLoadingState] = useState<
    'idle' | 'loading' | 'loaded'
  >('idle')

  const sizeClasses = clsx({
    'size-4': size === 'sm',
    'size-5': size === 'md',
    'size-6': size === 'lg',
    'size-7': size === 'xl',
  })

  const intentClasses = clsx({
    'text-primary hover:bg-primary/10': intent === 'primary',
    'text-text-tertiary hover:bg-text-tertiary/10': intent === 'normal',
    'text-success hover:bg-success/10': intent === 'success',
    'text-warning hover:bg-warning/10': intent === 'warning',
    'text-danger hover:bg-danger/10': intent === 'danger',
    'text-info hover:bg-info/10': intent === 'info',
    'text-text-primary hover:bg-text-primary/10': intent === 'text-primary',
    'text-text-secondary hover:bg-text-secondary/10':
      intent === 'text-secondary',
  })

  const buttonClasses = clsx(
    'flex items-center text-sm p-1 rounded cursor-pointer h-fit',
    'focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40',
    intentClasses,
    className,
  )
  const handleClick = async (
    e: React.MouseEvent<HTMLButtonElement, MouseEvent>,
  ) => {
    setLoadingState('loading')
    if (onClick) {
      await Promise.resolve(onClick(e))
    }
    setLoadingState('loaded')

    clearTimeout(timerRef.current)

    timerRef.current = setTimeout(() => {
      setLoadingState('idle')
    }, 1500)
  }

  // Never submits a form it sits in
  const buttonProps = {
    type: 'button' as const,
    'aria-label': label ?? tooltip,
    disabled,
    className: buttonClasses,
  }

  if (tooltip) {
    return (
      <Tooltip title={tooltip} placement='bottom' asChild>
        <button {...buttonProps} onClick={ActionIcon ? handleClick : onClick}>
          {loadingState === 'loaded' && ActionIcon ? (
            <ActionIcon className={sizeClasses} />
          ) : (
            <Icon className={sizeClasses} />
          )}
        </button>
      </Tooltip>
    )
  }

  return (
    <button {...buttonProps} onClick={onClick}>
      <Icon className={sizeClasses} />
    </button>
  )
}
