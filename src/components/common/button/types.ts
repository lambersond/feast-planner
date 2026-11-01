export type IconButtonSize = 'sm' | 'md' | 'lg' | 'xl'

export type IconButtonIntent =
  | 'primary'
  | 'normal'
  | 'warning'
  | 'danger'
  | 'success'
  | 'info'
  | 'custom'
  | 'text-primary'
  | 'text-secondary'

export type IconButtonProps = {
  icon: React.ElementType
  actionIcon?: React.ElementType
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void
  tooltip?: string
  /** What the button does, for screen readers. Defaults to the tooltip. */
  label?: string
  disabled?: boolean
  size?: IconButtonSize
  intent?: IconButtonIntent
  className?: string
}

export type LoadingButtonProps =
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    Icon?: React.ReactNode
    loadedText?: string
    loadedTextDurationMs?: number
    loadingIconClasses?: string
    hasEdit?: boolean
  }

/** Running what was clicked, just done with it, or neither. */
export type LoadingState = 'idle' | 'loading' | 'loaded'

export type ButtonVariant =
  'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost'

export type ButtonSize = 'sm' | 'md' | 'lg'

export type ButtonStyleOptions = {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Layout classes only, such as width or margins. */
  className?: string
}

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  ButtonStyleOptions & {
    ref?: React.Ref<HTMLButtonElement>
    icon?: React.ElementType
    /** Shows a spinner in place of the icon and disables the button. */
    loading?: boolean
  }
