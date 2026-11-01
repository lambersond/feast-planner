import { EMPTY_OPTION_ID, NO_OPTIONS_LABEL } from './constants'
import type { DropdownOption } from './types'

/** The stand-in option the button shows while nothing is chosen. */
export function emptyOption(label: string) {
  return { id: EMPTY_OPTION_ID, label }
}

/**
 * What the button starts on: nothing with `defaultEmpty`, else the option
 * with `defaultSelectedId`, else the first one.
 */
export function getInitialChoice<S, T>(
  options: DropdownOption<S, T>[],
  {
    defaultEmpty,
    placeholder,
    defaultSelectedId,
  }: { defaultEmpty: boolean; placeholder: string; defaultSelectedId?: S },
) {
  if (defaultEmpty) {
    return emptyOption(placeholder)
  }

  if (defaultSelectedId) {
    const defaultOption = options.find(
      option => option.id === defaultSelectedId,
    )
    if (defaultOption) {
      return defaultOption
    }
  }

  return options?.[0] || emptyOption(NO_OPTIONS_LABEL)
}

/** The options whose search text has the search term in it, in any case. */
export function filterOptions<S, T>(
  options: DropdownOption<S, T>[],
  searchTerm: string,
) {
  if (!searchTerm) return options

  const term = searchTerm.toLowerCase()
  return options.filter(
    option => option.searchText?.toLowerCase().includes(term) ?? false,
  )
}

export function isOptionSelected<S, T>(
  selected: DropdownOption<S, T>[],
  optionId: S,
) {
  return selected.some(item => item.id === optionId)
}

/** The selection without the option if it was in it, or with it if not. */
export function toggleOption<S, T>(
  selected: DropdownOption<S, T>[],
  option: DropdownOption<S, T>,
) {
  return isOptionSelected(selected, option.id)
    ? selected.filter(item => item.id !== option.id)
    : [...selected, option]
}

/** What the button says when more than one option can be chosen. */
export function getMultiSelectionText<S, T>(
  selected: DropdownOption<S, T>[],
  placeholder: string,
) {
  if (selected.length === 0) {
    return placeholder
  }
  if (selected.length === 1) {
    return selected[0].label
  }
  return `${selected.length} selected`
}
