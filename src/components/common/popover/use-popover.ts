import { createContext, useContext } from 'react'
import type { PopoverState } from './use-popover-state'

export const PopoverContext = createContext<PopoverState | undefined>(undefined)

export const usePopover = () => {
  const context = useContext(PopoverContext)

  return context as PopoverState
}
