import type { PhotoInputsProps } from './types'

/**
 * The file inputs behind Take a photo and Choose a photo: the camera, which
 * only phones and tablets open straight away, and the device's photos. They
 * stay hidden, as buttons in the app's style open them with
 * `usePhotoInputs`, so they can go anywhere.
 */
export function PhotoInputs({
  cameraRef,
  libraryRef,
  onChange,
}: Readonly<PhotoInputsProps>) {
  return (
    <>
      <input
        ref={cameraRef}
        type='file'
        accept='image/*'
        capture='environment'
        aria-label='Take a photo for the recipe'
        onChange={onChange}
        className='hidden'
      />
      <input
        ref={libraryRef}
        type='file'
        accept='image/*'
        aria-label='Choose a photo for the recipe'
        onChange={onChange}
        className='hidden'
      />
    </>
  )
}
