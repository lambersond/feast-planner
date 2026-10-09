import type { LucideIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

export type FieldProps = {
  label: string
  /** Hides the label visually. Screen readers still read it. */
  hideLabel?: boolean
  required?: boolean
  /** Help text under the field, replaced by the error when there is one. */
  hint?: ReactNode
  error?: string
  /** Classes for the wrapper, such as width or grid placement. */
  className?: string
}

export type TextFieldProps = FieldProps &
  Omit<ComponentProps<'input'>, 'className'> & {
    icon?: LucideIcon
    /** A shorter field for dense lists, like ingredient rows. */
    compact?: boolean
  }

export type TextAreaProps = FieldProps &
  Omit<ComponentProps<'textarea'>, 'className'> & {
    compact?: boolean
  }
