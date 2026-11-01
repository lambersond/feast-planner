export const SIZE_VARIANTS = {
  sm: {
    button: 'pl-3 pr-1.5 py-1.5 text-sm',
    icon: 'size-4',
    option: 'px-3 py-1.5 text-sm',
    searchInput: 'px-2 py-1.5 text-xs',
    label: 'text-[13px]',
    checkbox: 'size-3.5',
    clearButton: 'right-8',
  },
  md: {
    button: 'pl-4 pr-2 py-2 text-md',
    icon: 'size-5',
    option: 'px-4 py-2 text-md',
    searchInput: 'px-3 py-2 text-sm',
    label: 'text-sm',
    checkbox: 'size-4',
    clearButton: 'right-9',
  },
  lg: {
    button: 'pl-5 pr-2.5 py-2.5 text-lg',
    icon: 'size-6',
    option: 'px-5 py-3 text-lg',
    searchInput: 'px-4 py-2.5 text-base',
    label: 'text-sm',
    checkbox: 'size-5',
    clearButton: 'right-11',
  },
} as const

// The id of the stand-in option shown while nothing is chosen
export const EMPTY_OPTION_ID = 'default-empty'

// What the button says when there are no options to start on
export const NO_OPTIONS_LABEL = 'No Options Available'
