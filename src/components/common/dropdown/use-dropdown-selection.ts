import { useEffect, useState } from 'react'
import { EMPTY_OPTION_ID } from './constants'
import {
  emptyOption,
  getInitialChoice,
  getMultiSelectionText,
  isOptionSelected,
  toggleOption,
} from './utils'
import type { DropdownOption, DropdownSelectionOptions } from './types'

/**
 * The chosen option, or options with `multiselection`, and what the button
 * says about them.
 */
export function useDropdownSelection<S, T>({
  options,
  onSelect,
  selected,
  defaultSelectedId,
  defaultEmpty,
  placeholder,
  multiselection,
  clearAfterSelect,
}: DropdownSelectionOptions<S, T>) {
  const [choice, setChoice] = useState(() =>
    getInitialChoice(options, { defaultEmpty, placeholder, defaultSelectedId }),
  )
  const [selectedItems, setSelectedItems] = useState<DropdownOption<S, T>[]>([])

  useEffect(() => {
    if (!selected) return

    if (multiselection) {
      setSelectedItems(Array.isArray(selected) ? selected : [selected])
    } else {
      setChoice(selected)
    }
  }, [selected, multiselection])

  const choose = (option: DropdownOption<S, T>) => {
    setChoice(option)
    onSelect(option)

    if (clearAfterSelect) {
      setChoice(emptyOption(placeholder))
    }
  }

  const toggle = (option: DropdownOption<S, T>) => {
    const newSelection = toggleOption(selectedItems, option)

    setSelectedItems(newSelection)
    onSelect(newSelection as any)

    if (clearAfterSelect) {
      setSelectedItems([])
    }
  }

  const onClear = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (multiselection) {
      setSelectedItems([])
      onSelect([] as any)
    } else {
      const empty = emptyOption(placeholder)
      setChoice(empty)
      onSelect(empty as any)
    }
  }

  const isSelected = (optionId: S) => isOptionSelected(selectedItems, optionId)

  const buttonText = multiselection
    ? getMultiSelectionText(selectedItems, placeholder)
    : choice.label

  const hasSelection = multiselection
    ? selectedItems.length > 0
    : choice.id !== EMPTY_OPTION_ID

  return { buttonText, hasSelection, isSelected, choose, toggle, onClear }
}
