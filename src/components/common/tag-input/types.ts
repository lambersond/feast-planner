import type { Ref } from 'react'

export type TagInputProps = {
  label: string
  value: string[]
  onChange: (tags: string[]) => void
  onBlur?: VoidFunction
  /** Tags to suggest while typing, such as ones used on other recipes. */
  suggestions?: string[]
  hint?: string
  error?: string
  placeholder?: string
  inputRef?: Ref<HTMLInputElement>
}
