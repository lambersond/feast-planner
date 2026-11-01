'use client'

import { useState } from 'react'
import clsx from 'clsx'
import { CookingPot } from 'lucide-react'
import Image from 'next/image'
import type { RecipePictureProps } from './types'

/**
 * A recipe's photo, filling the frame it's in, or a cooking pot when it has
 * none or it won't load: another site's photo that's gone, or one the image
 * optimizer has no resizes left for this month. The frame sets the size and
 * shape, and centres the pot.
 */
export function RecipePicture({
  src,
  alt = '',
  className,
  iconClassName,
  ...props
}: Readonly<RecipePictureProps>) {
  // Which photo failed, so a new one gets its own try
  const [failed, setFailed] = useState<string>()

  if (!src || failed === src) {
    return <CookingPot aria-hidden className={iconClassName} />
  }

  return (
    <Image
      {...props}
      src={src}
      alt={alt}
      fill
      onError={() => setFailed(src)}
      className={clsx('object-cover', className)}
    />
  )
}
