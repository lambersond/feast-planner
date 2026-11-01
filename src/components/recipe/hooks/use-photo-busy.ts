import { createContext, type Dispatch, type SetStateAction, use } from 'react'

// Whether a photo added on the recipe's page is still on its way there, so
// the edit form, which would open without it, waits
export const PhotoBusyContext = createContext(false)
export const SetPhotoBusyContext = createContext<
  Dispatch<SetStateAction<boolean>>
>(() => false)

export const usePhotoBusy = () => use(PhotoBusyContext)

export const useSetPhotoBusy = () => use(SetPhotoBusyContext)
