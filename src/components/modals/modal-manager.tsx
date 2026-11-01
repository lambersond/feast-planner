import { type ComponentType, Suspense, useContext } from 'react'
import { MODALS } from './registry'
import { ModalStateContext } from '@/hooks/modal-state'
import type { ModalName } from '@/hooks/types'

// Shown while a modal's code loads the first time it opens. Matches the
// common CircularLoader's full-screen look.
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

export const ModalManager = () => {
  const state = useContext(ModalStateContext)

  return Object.entries(state).map(([modal, opened]) => {
    if (!opened) return
    const Component = MODALS[modal as ModalName] as ComponentType<{
      open?: boolean
    }>

    return (
      <Suspense key={`${modal}-${opened.instance}`} fallback={<LoadingModal />}>
        <Component open {...opened.props} />
      </Suspense>
    )
  })
}
