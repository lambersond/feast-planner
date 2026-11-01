import type { ChangeEvent, Ref } from 'react'

/** What the hidden file inputs behind Take a photo and Choose a photo need. */
export type PhotoInputsProps = {
  cameraRef: Ref<HTMLInputElement>
  libraryRef: Ref<HTMLInputElement>
  onChange: (event: ChangeEvent<HTMLInputElement>) => void
}
