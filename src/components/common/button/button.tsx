import { LoaderCircle } from 'lucide-react'
import { cx } from '@/utils/cx'
import type {
  ButtonProps,
  ButtonSize,
  ButtonStyleOptions,
  ButtonVariant,
  IconButtonProps,
} from './types'

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-slate-700 disabled:text-slate-400',
  secondary:
    'border border-slate-600 text-slate-100 hover:border-slate-500 hover:bg-slate-700/60 disabled:text-slate-500',
  ghost: 'text-sky-300 hover:bg-sky-400/10 disabled:text-slate-500',
  danger:
    'bg-red-600 text-white hover:bg-red-500 disabled:bg-slate-700 disabled:text-slate-400',
  'danger-ghost': 'text-red-400 hover:bg-red-500/10 disabled:text-slate-500',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-sm',
  md: 'h-10 gap-2 px-4 text-sm',
  lg: 'h-12 gap-2 px-5 text-base',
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
  return cx(
    'inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed',
    FOCUS_RING,
    VARIANTS[variant],
    SIZES[size],
    className,
  )
}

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
      className={buttonStyles({ variant, size, className })}
    >
      {loading ? (
        <LoaderCircle className={cx(iconClass, 'animate-spin')} />
      ) : (
        Icon && <Icon className={iconClass} />
      )}
      {children}
    </button>
  )
}

const ICON_BUTTON_VARIANTS: Record<
  NonNullable<IconButtonProps['variant']>,
  string
> = {
  ghost: 'text-slate-300 hover:bg-slate-700/70 hover:text-slate-50',
  danger: 'text-slate-300 hover:bg-red-500/15 hover:text-red-400',
  overlay: 'bg-slate-950/60 text-white backdrop-blur-sm hover:bg-slate-950/80',
}

const ICON_BUTTON_SIZES: Record<ButtonSize, [string, string]> = {
  sm: ['size-8', 'size-4'],
  md: ['size-10', 'size-5'],
  lg: ['size-12', 'size-6'],
}

/** A button that shows only an icon, labelled for screen readers. */
export function IconButton({
  label,
  icon: Icon,
  variant = 'ghost',
  size = 'md',
  className,
  type = 'button',
  ...props
}: Readonly<IconButtonProps>) {
  const [box, icon] = ICON_BUTTON_SIZES[size]

  return (
    <button
      {...props}
      type={type}
      aria-label={label}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        FOCUS_RING,
        ICON_BUTTON_VARIANTS[variant],
        box,
        className,
      )}
    >
      <Icon className={icon} />
    </button>
  )
}
