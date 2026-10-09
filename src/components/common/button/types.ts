import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'

export type ButtonVariant =
  'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost'

export type ButtonSize = 'sm' | 'md' | 'lg'

export type ButtonStyleOptions = {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Layout classes only, such as width or margins. */
  className?: string
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  ButtonStyleOptions & {
    icon?: LucideIcon
    /** Shows a spinner in place of the icon and disables the button. */
    loading?: boolean
  }

export type IconButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children' | 'aria-label'
> & {
  /** What the button does, read out by screen readers. */
  label: string
  icon: LucideIcon
  /** `overlay` sits on top of photos. */
  variant?: 'ghost' | 'danger' | 'overlay'
  size?: ButtonSize
}
