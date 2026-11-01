import { type ReactNode, useReducer } from 'react'
import { ModalManager } from './modal-manager'
import {
  ModalDispatchContext,
  modalReducer,
  ModalStateContext,
} from '@/hooks/modal-state'

export const ModalProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(modalReducer, {})

  return (
    <ModalDispatchContext.Provider value={dispatch}>
      <ModalStateContext.Provider value={state}>
        {children}
        <ModalManager />
      </ModalStateContext.Provider>
    </ModalDispatchContext.Provider>
  )
}
