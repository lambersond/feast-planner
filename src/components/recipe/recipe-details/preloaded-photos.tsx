'use client'

import { getImageProps } from 'next/image'
import { preload } from 'react-dom'
import { PHOTO_SIZES } from './constants'
import type { PreloadedPhotosProps } from './types'
import type { ReactNode } from 'react'

/**
 * Has the browser load recipes' photos at the size their pages show them,
 * ahead of showing them, after what's shown: as a meal's page does its
 * other dishes', so choosing one shows its photo at once, and saving the
 * page for offline saves them with it. Nothing shows.
 */
export function PreloadedPhotos({
  srcs,
}: Readonly<PreloadedPhotosProps>): ReactNode {
  for (const src of srcs) {
    // As PagePhoto shows it: filling its frame, in the page's sizes
    const { props } = getImageProps({
      src,
      alt: '',
      fill: true,
      sizes: PHOTO_SIZES,
    })
    preload(props.src, {
      as: 'image',
      imageSrcSet: props.srcSet,
      imageSizes: props.sizes,
      fetchPriority: 'low',
    })
  }
  return
}
