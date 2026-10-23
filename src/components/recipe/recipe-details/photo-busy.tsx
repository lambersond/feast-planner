'use client'

import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  use,
  useState,
} from 'react'

// Whether a photo added on the recipe's page is still on its way there, so
// the edit form, which would open without it, waits
const BusyContext = createContext(false)
const SetBusyContext = createContext<Dispatch<SetStateAction<boolean>>>(
  () => false,
)

export function PhotoBusyProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [busy, setBusy] = useState(false)

  return (
    <SetBusyContext.Provider value={setBusy}>
      <BusyContext.Provider value={busy}>{children}</BusyContext.Provider>
    </SetBusyContext.Provider>
  )
}

export const usePhotoBusy = () => use(BusyContext)

export const useSetPhotoBusy = () => use(SetBusyContext)
