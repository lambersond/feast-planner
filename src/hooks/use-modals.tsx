import {
  type ComponentProps,
  type ComponentType,
  type Dispatch,
  type ReactNode,
  createContext,
  Suspense,
  useContext,
  useReducer,
} from 'react'
import { MODALS } from '@/modals'

type ModalMap = typeof MODALS
type Modal = keyof ModalMap
type ModalPropsOf<M extends Modal> = ComponentProps<ModalMap[M]>

type OpenModal = { props: object; instance: number }
type ModalState = Partial<Record<Modal, OpenModal>>
type ModalAction =
  | { type: 'open'; modal: Modal; props: object }
  | { type: 'close'; modal: Modal }

const reducer = (state: ModalState, action: ModalAction): ModalState => {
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

// Shown while a modal's code loads the first time it opens. Matches the
// common CircularLoader's full-screen look, which hooks can't import.
function LoadingModal() {
  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center bg-scrim/30 backdrop-blur-sm'>
      <div className='rounded-xl bg-appbar/90 p-6 shadow-xl'>
        <div
          role='status'
          className='inline-block size-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent text-primary'
        >
          <span className='sr-only'>Loading</span>
        </div>
      </div>
    </div>
  )
}

const ModalManager = () => {
  const state = useContext(ModalStateCtx)

  return Object.entries(state).map(([modal, opened]) => {
    if (!opened) return
    const Component = MODALS[modal as Modal] as ComponentType<{
      open?: boolean
    }>

    return (
      <Suspense key={`${modal}-${opened.instance}`} fallback={<LoadingModal />}>
        <Component open {...opened.props} />
      </Suspense>
    )
  })
}

const ModalStateCtx = createContext<ModalState>({})
const ModalDispatchCtx = createContext<Dispatch<ModalAction> | undefined>(
  undefined,
)

export const ModalProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(reducer, {})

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
    throw new Error('useModals must be used within a ModalProvider')
  }

  const openModal = <M extends Modal>(modal: M, props: ModalPropsOf<M>) =>
    dispatch({ type: 'open', modal, props })
  const closeModal = (modal: Modal) => dispatch({ type: 'close', modal })

  return { openModal, closeModal }
}
