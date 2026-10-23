import { type ChangeEvent, useRef } from 'react'

/**
 * The file inputs behind Take a photo and Choose a photo: the camera, which
 * only phones and tablets open straight away, and the device's photos. They
 * stay hidden, as buttons in the app's style open them, so render `inputs`
 * anywhere. `onFile` gets each photo picked, even the same one again.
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

  const inputs = (
    <>
      <input
        ref={camera}
        type='file'
        accept='image/*'
        capture='environment'
        aria-label='Take a photo for the recipe'
        onChange={onChange}
        className='hidden'
      />
      <input
        ref={library}
        type='file'
        accept='image/*'
        aria-label='Choose a photo for the recipe'
        onChange={onChange}
        className='hidden'
      />
    </>
  )

  return {
    takePhoto: () => camera.current?.click(),
    choosePhoto: () => library.current?.click(),
    inputs,
  }
}
