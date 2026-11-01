import type { FormHTMLAttributes, ReactNode } from 'react'

export type FormProps = Omit<
  FormHTMLAttributes<HTMLFormElement>,
  'className'
> & {
  children: ReactNode
}
