import { type MouseEvent, useCallback, useRef, memo } from 'react'
import { classNames, sizes, variants } from './constants'
import type { ButtonProps } from './types'

function _Button({
  onClick,
  children,
  variant = 'primary',
  size = 'md',
  startIcon,
  className,
  ...props
}: ButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const rippleElement = document.createElement('span')
      const diameter = Math.max(event.currentTarget.clientWidth, event.currentTarget.clientHeight)
      const radius = diameter / 2

      rippleElement.style.width = rippleElement.style.height = `${diameter}px`
      rippleElement.style.left = `${event.nativeEvent.offsetX - radius}px`
      rippleElement.style.top = `${event.nativeEvent.offsetY - radius}px`
      rippleElement.classList.add('ripple')
      event.currentTarget.appendChild(rippleElement)

      setTimeout(() => {
        buttonRef?.current?.removeChild(rippleElement)
      }, 600)

      onClick?.(event)
    },
    [onClick],
  )

  return (
    <button
      className={`${classNames} ${variants[variant]} ${sizes[size]} ${className}`}
      onClick={handleClick}
      ref={buttonRef}
      {...props}
    >
      {startIcon}
      {children}
    </button>
  )
}

export const Button = memo(_Button)
