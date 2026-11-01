import { createContext, type Dispatch } from 'react'
import type { ModalAction, ModalState } from './types'

/** The modals open, each with the props it was opened with. */
export const ModalStateContext = createContext<ModalState>({})

/** Opens and closes modals, within a ModalProvider. */
export const ModalDispatchContext = createContext<
  Dispatch<ModalAction> | undefined
>(undefined)

export const modalReducer = (
  state: ModalState,
  action: ModalAction,
): ModalState => {
  switch (action.type) {
    case 'open': {
      // A new instance each time, so opening it again starts fresh
      const instance = (state[action.modal]?.instance ?? 0) + 1
      return { ...state, [action.modal]: { props: action.props, instance } }
    }
    case 'close': {
      const next = { ...state }
      delete next[action.modal]
      return next
    }
    default: {
      // Ensures exhaustiveness check
      throw new Error(`Unhandled action type: ${action}`)
    }
  }
}
