import type { SelectHTMLAttributes } from 'react'

export interface SelectProps extends Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'size'
> {
  label?: string
  name?: string
  size?: 'sm' | 'md' | 'lg'
  containerClassName?: string
}
