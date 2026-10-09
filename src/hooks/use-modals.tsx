import {
  type Dispatch,
  type ReactNode,
  createContext,
  useReducer,
  useContext,
  Suspense,
} from 'react'
import { MODALS } from '@/modals'

type ModalMap = typeof MODALS
type Modal = keyof ModalMap
type ModalState = Record<Modal, { open: boolean; props: object }>
type ModalAction<T extends Modal> =
  | {
      type: 'open'
      modal: T
      props: Parameters<ModalMap[T]>[0]
    }
  | { type: 'close'; modal: T }

const reducer = (state: ModalState, action: ModalAction<Modal>): ModalState => {
  switch (action.type) {
    case 'open': {
      return { ...state, [action.modal]: { open: true, props: action.props } }
    }
    case 'close': {
      return { ...state, [action.modal]: { open: false, props: {} } }
    }
    default: {
      // Ensures exhaustiveness check
      throw new Error(`Unhandled action type: ${action}`)
    }
  }
}

const ModalManager = () => {
  const state = useContext(ModalStateCtx)

  if (!state) return

  const modals = Object.entries(state).map(([modal, state]) => {
    const Component = MODALS[modal as Modal]
    const props = state.props as any //Parameters<typeof Component>[0]

    // Keyed by open state so each opening starts fresh
    return (
      <Suspense key={modal}>
        <Component key={String(state.open)} open={state.open} {...props} />
      </Suspense>
    )
  })

  return <>{modals}</>
}

const ModalStateCtx = createContext<ModalState | undefined>(undefined)
const ModalDispatchCtx = createContext<
  Dispatch<ModalAction<keyof ModalMap>> | undefined
>(undefined)

export const ModalProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(reducer, {} as ModalState)

  return (
    <ModalDispatchCtx.Provider value={dispatch}>
      <ModalStateCtx.Provider value={state}>
        {children}
        <ModalManager />
      </ModalStateCtx.Provider>
    </ModalDispatchCtx.Provider>
  )
}

export const useModals = () => {
  const dispatch = useContext(ModalDispatchCtx)

  if (dispatch === undefined) {
    throw new Error('useModalApis must be used within a ModalProvider')
  }

  const openModal = (
    modal: Modal,
    props: Parameters<ModalMap[typeof modal]>[0],
  ) => dispatch({ type: 'open', modal, props })
  const closeModal = (modal: Modal) => dispatch({ type: 'close', modal })

  return { openModal, closeModal }
}
