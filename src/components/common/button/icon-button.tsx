'use client'

import clsx from 'clsx'
import { Tooltip } from '../tooltip'
import { useLoadingState } from './use-loading-state'
import type { IconButtonIntent, IconButtonProps, IconButtonSize } from './types'

// How long the action icon shows after a click
const ACTION_ICON_DURATION_MS = 1500

const SIZE_CLASSES: Record<IconButtonSize, string> = {
  sm: 'size-4',
  md: 'size-5',
  lg: 'size-6',
  xl: 'size-7',
}

const INTENT_CLASSES: Record<IconButtonIntent, string> = {
  primary: 'text-primary hover:bg-primary/10',
  normal: 'text-text-tertiary hover:bg-text-tertiary/10',
  success: 'text-success hover:bg-success/10',
  warning: 'text-warning hover:bg-warning/10',
  danger: 'text-danger hover:bg-danger/10',
  info: 'text-info hover:bg-info/10',
  'text-primary': 'text-text-primary hover:bg-text-primary/10',
  'text-secondary': 'text-text-secondary hover:bg-text-secondary/10',
  // No colors of its own, so the className sets them
  custom: '',
}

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
  const { loadingState, startLoading, showLoaded } = useLoadingState(
    ACTION_ICON_DURATION_MS,
  )

  const sizeClasses = SIZE_CLASSES[size]

  const buttonClasses = clsx(
    'flex items-center text-sm p-1 rounded cursor-pointer h-fit',
    'focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40',
    INTENT_CLASSES[intent],
    className,
  )
  const handleClick = async (
    e: React.MouseEvent<HTMLButtonElement, MouseEvent>,
  ) => {
    startLoading()
    if (onClick) {
      await Promise.resolve(onClick(e))
    }
    showLoaded()
  }

  // Never submits a form it sits in
  const buttonProps = {
    type: 'button' as const,
    'aria-label': label ?? tooltip,
    disabled,
    className: buttonClasses,
  }

  if (tooltip) {
    const ShownIcon =
      loadingState === 'loaded' && ActionIcon ? ActionIcon : Icon

    return (
      <Tooltip title={tooltip} placement='bottom' asChild>
        <button {...buttonProps} onClick={ActionIcon ? handleClick : onClick}>
          <ShownIcon className={sizeClasses} />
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
