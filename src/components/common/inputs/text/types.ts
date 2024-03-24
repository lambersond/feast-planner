import type { ChangeEventHandler, InputHTMLAttributes, DetailedHTMLProps } from 'react'

export type TextInputProps =
  | {
      type?: 'input'
      onChange: ChangeEventHandler<HTMLInputElement>
      className?: string
      inputProps?: Omit<
        DetailedHTMLProps<InputHTMLAttributes<HTMLInputElement>, HTMLInputElement>,
        'onChange'
      >
    }
  | {
      type: 'form'
      onChange?: ChangeEventHandler<HTMLInputElement>
      className?: string
      inputProps?: Omit<
        DetailedHTMLProps<InputHTMLAttributes<HTMLInputElement>, HTMLInputElement>,
        'onChange'
      >
    }
