import { PHOTO_FRAME } from './constants'
import { PagePhoto } from './page-photo'

/**
 * A recipe's photo at the top of its page, for someone who can't change
 * it. Nothing when it has none.
 */
export function ShownPhoto({ src }: Readonly<{ src: string }>) {
  if (!src) return

  return (
    <div className={PHOTO_FRAME}>
      <PagePhoto src={src} />
    </div>
  )
}
