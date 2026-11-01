'use client'

import clsx from 'clsx'
import { useLoadingState } from './use-loading-state'
import type { LoadingButtonProps } from './types'

export function LoadingButton({
  Icon,
  hasEdit = false,
  loadedText = 'Loaded',
  loadedTextDurationMs = 2000,
  loadingIconClasses = 'text-on-primary size-5',
  ...props
}: Readonly<LoadingButtonProps>) {
  const { loadingState, startLoading, showLoaded, resetLoading } =
    useLoadingState(loadedTextDurationMs)

  if (hasEdit === false) return

  const handleClick = async (
    e: React.MouseEvent<HTMLButtonElement, MouseEvent>,
  ) => {
    startLoading()
    try {
      if (props.onClick) {
        await Promise.resolve(props.onClick(e))
      }
    } catch {
      // Didn't work, so don't say it did
      resetLoading()
      return
    }
    showLoaded()
  }

  return (
    <button
      {...props}
      onClick={handleClick}
      className={clsx(
        'flex gap-2 items-center transition-all duration-200 ease-in-out',
        {
          'cursor-pointer': loadingState !== 'loading',
          'cursor-not-allowed': loadingState === 'loading',
        },
        props.className,
      )}
    >
      {loadingState === 'loading' && (
        <div
          className={clsx(
            'inline-block animate-spin rounded-full border-solid border-current border-r-transparent border-2',
            loadingIconClasses,
          )}
        />
      )}
      {loadingState === 'loaded' && (
        <p className='text-center w-full'>{loadedText}</p>
      )}
      {loadingState === 'idle' && Icon}
      {loadingState !== 'loaded' && props.children}
    </button>
  )
}
