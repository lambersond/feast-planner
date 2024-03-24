import type { ChangeEventHandler, DetailedHTMLProps, TextareaHTMLAttributes } from 'react'

export type TextAreaInputProps =
  | {
      type?: 'textarea'
      onChange: ChangeEventHandler<HTMLTextAreaElement>
      className?: string
      textAreaProps?: Omit<
        DetailedHTMLProps<TextareaHTMLAttributes<HTMLTextAreaElement>, HTMLTextAreaElement>,
        'onChange'
      >
    }
  | {
      type: 'form'
      onChange?: ChangeEventHandler<HTMLTextAreaElement>
      className?: string
      textAreaProps?: Omit<
        DetailedHTMLProps<TextareaHTMLAttributes<HTMLTextAreaElement>, HTMLTextAreaElement>,
        'onChange'
      >
    }
