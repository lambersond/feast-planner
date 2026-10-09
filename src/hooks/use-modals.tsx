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
import { LoaderCircle } from 'lucide-react'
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

// Shown while a modal's code loads the first time it opens
function LoadingModal() {
  return (
    <div
      role='status'
      className='fixed inset-0 z-50 grid place-items-center bg-slate-950/60'
    >
      <LoaderCircle className='size-8 animate-spin text-slate-300' />
      <span className='sr-only'>Loading</span>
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
