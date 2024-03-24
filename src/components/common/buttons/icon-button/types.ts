import type { ButtonHTMLAttributes, DetailedHTMLProps, ReactNode } from 'react'

export type Size = 'sm' | 'md' | 'lg'

export type IconButtonProps = Omit<
  DetailedHTMLProps<ButtonHTMLAttributes<HTMLButtonElement>, HTMLButtonElement>,
  'ref'
> & {
  children: ReactNode
  size?: Size
}
