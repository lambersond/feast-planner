import clsx from 'clsx'
import { buttonStyles } from './button-styles'
import type { ButtonProps, ButtonSize } from './types'

const ICON_SIZES: Record<ButtonSize, string> = {
  sm: 'size-4',
  md: 'size-4',
  lg: 'size-5',
}

/** A text button, in the style of gr8-retros' buttons. */
export function Button({
  variant,
  size = 'md',
  icon: Icon,
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: Readonly<ButtonProps>) {
  const iconClass = ICON_SIZES[size]

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles({ variant, size, className })}
    >
      {loading ? (
        <span
          className={clsx(
            'inline-block animate-spin rounded-full border-2 border-solid border-current border-r-transparent',
            iconClass,
          )}
        />
      ) : (
        Icon && <Icon className={iconClass} />
      )}
      {children}
    </button>
  )
}
