import { ButtonHTMLAttributes, DetailedHTMLProps, ReactNode } from 'react'

export type Variant = 'primary' | 'secondary' | 'text' | 'icon'
export type Size = 'sm' | 'md' | 'lg' | 'icon'

export type ButtonProps = DetailedHTMLProps<
  ButtonHTMLAttributes<HTMLButtonElement>,
  HTMLButtonElement
> & {
  variant?: Variant
  size?: Size
  startIcon?: ReactNode
}
