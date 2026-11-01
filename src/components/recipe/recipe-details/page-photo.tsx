import { RecipePicture } from '../recipe-picture'
import { PHOTO_SIZES } from './constants'

// The title follows, so screen readers skip it rather than hear it twice
export function PagePhoto({ src }: Readonly<{ src: string }>) {
  return (
    <RecipePicture
      src={src}
      preload
      sizes={PHOTO_SIZES}
      iconClassName='size-14 md:size-20'
    />
  )
}
