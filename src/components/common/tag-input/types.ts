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

export type TagInputStateOptions = Pick<
  TagInputProps,
  'value' | 'onChange' | 'onBlur' | 'suggestions' | 'inputRef'
>

export type TagListProps = {
  label: string
  tags: string[]
  onRemove: (tag: string) => void
}

export type TagSuggestionsProps = {
  /** The field's id, which the list's and its options' ids start with. */
  id: string
  label: string
  options: string[]
  /** The index of the option the arrow keys are on, or -1. */
  active: number
  onPick: (tag: string) => void
}
