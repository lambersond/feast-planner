'use client'

import { type ReactNode, useState } from 'react'
import { PhotoBusyContext, SetPhotoBusyContext } from '../hooks/use-photo-busy'

export function PhotoBusyProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [busy, setBusy] = useState(false)

  return (
    <SetPhotoBusyContext.Provider value={setBusy}>
      <PhotoBusyContext.Provider value={busy}>
        {children}
      </PhotoBusyContext.Provider>
    </SetPhotoBusyContext.Provider>
  )
}
