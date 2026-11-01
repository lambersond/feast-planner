import { type ChangeEvent, useRef } from 'react'
import type { PhotoInputsProps } from './types'

/**
 * Opens the file inputs behind Take a photo and Choose a photo: the camera,
 * which only phones and tablets open straight away, and the device's
 * photos. They stay hidden, as buttons in the app's style open them, so
 * render `PhotoInputs` with `inputs` anywhere. `onFile` gets each photo
 * picked, even the same one again.
 */
export function usePhotoInputs(onFile: (file: File) => void) {
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // So the same photo can be chosen again
    event.target.value = ''
    if (file) onFile(file)
  }

  const inputs: PhotoInputsProps = {
    cameraRef: camera,
    libraryRef: library,
    onChange,
  }

  return {
    takePhoto: () => camera.current?.click(),
    choosePhoto: () => library.current?.click(),
    inputs,
  }
}
