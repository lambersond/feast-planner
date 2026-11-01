export type DropdownOption<S = string, T = string> = {
  id: S
  label: React.ReactNode
  searchText?: string
  value?: T
}

export type DropdownSize = 'sm' | 'md' | 'lg'

export type DropdownProps<S = string, T = string | number> = {
  options: DropdownOption<S, T>[]
  defaultSelectedId?: S
  selected?: DropdownOption<S, T>
  onSelect: (option: DropdownOption<S, T>) => void
  label?: string
  name?: string
  required?: boolean
  defaultEmpty?: boolean
  placeholder?: string
  width?: string
  searchable?: boolean
  searchPlaceholder?: string
  size?: DropdownSize
  multiselection?: boolean
  clearable?: boolean
  clearAfterSelect?: boolean
}

/** Where the open list sits on the page, under the button. */
export type DropdownPosition = {
  top: number
  left: number
  width: number
}

export type DropdownSelectionOptions<S, T> = Pick<
  DropdownProps<S, T>,
  'options' | 'onSelect' | 'selected' | 'defaultSelectedId'
> & {
  defaultEmpty: boolean
  placeholder: string
  multiselection: boolean
  clearAfterSelect: boolean
}

export type DropdownItemProps<S, T> = {
  option: DropdownOption<S, T>
  size: DropdownSize
  multiselection: boolean
  selected: boolean
  onSelect: (option: DropdownOption<S, T>) => void
}
