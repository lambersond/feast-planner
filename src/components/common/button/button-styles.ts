import clsx from 'clsx'
import type { ButtonSize, ButtonStyleOptions, ButtonVariant } from './types'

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
