import type { DetailedHTMLProps, LabelHTMLAttributes, ReactNode } from 'react'

export type LabelProps = {
  children: ReactNode
  text: string
  required?: boolean
  labelProps?: DetailedHTMLProps<LabelHTMLAttributes<HTMLLabelElement>, HTMLLabelElement>
}
