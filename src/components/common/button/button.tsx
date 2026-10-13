import clsx from 'clsx'
import type {
  ButtonProps,
  ButtonSize,
  ButtonStyleOptions,
  ButtonVariant,
} from './types'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary/90 text-on-primary hover:not-disabled:bg-primary',
  secondary:
    'border border-border-light text-text-primary hover:not-disabled:bg-hover',
  ghost: 'text-primary hover:not-disabled:bg-primary/10',
  danger: 'bg-danger/90 text-on-primary hover:not-disabled:bg-danger',
  'danger-ghost': 'text-danger hover:not-disabled:bg-danger/10',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-sm',
  // 44 px, the smallest comfortable tap
  md: 'h-11 gap-2 rounded-xl px-4 text-sm',
  lg: 'h-12 gap-2 rounded-xl px-5 text-base',
}

const ICON_SIZES: Record<ButtonSize, string> = {
  sm: 'size-4',
  md: 'size-4',
  lg: 'size-5',
}

/** Button classes, for links that should look like buttons. */
export function buttonStyles({
  variant = 'primary',
  size = 'md',
  className,
}: ButtonStyleOptions = {}) {
  return clsx(
    'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors',
    'not-disabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    VARIANTS[variant],
    SIZES[size],
    className,
  )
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
