import type { ImageProps } from 'next/image'

export type RecipePictureProps = Pick<
  ImageProps,
  'sizes' | 'loading' | 'preload'
> & {
  /** The photo's address, or nothing for a recipe without one. */
  src: string
  /** Empty by default, since the recipe's title is always beside it. */
  alt?: string
  /** Classes for the photo, such as a hover effect. */
  className?: string
  /** Classes for the cooking pot shown in its place, such as its size. */
  iconClassName?: string
}
