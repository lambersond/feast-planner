import { useContext } from 'react'
import { ModalDispatchContext } from './modal-state'
import type { ModalName, ModalPropsByName } from './types'

export const useModals = () => {
  const dispatch = useContext(ModalDispatchContext)

  if (dispatch === undefined) {
    throw new Error('useModals must be used within a ModalProvider')
  }

  const openModal = <M extends ModalName>(
    modal: M,
    props: ModalPropsByName[M],
  ) => dispatch({ type: 'open', modal, props })
  const closeModal = (modal: ModalName) => dispatch({ type: 'close', modal })

  return { openModal, closeModal }
}
