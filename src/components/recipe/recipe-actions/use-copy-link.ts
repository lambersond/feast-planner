import { useEffect, useState } from 'react'
import { copyPageLink } from './utils'

// How long "Link copied" shows, after copying from the menu
const COPIED_FOR_MS = 3000

/**
 * Copying the page's link from the More menu, and whether it worked, for the
 * page to say so once the menu has closed.
 */
export function useCopyLink() {
  const [copied, setCopied] = useState<'copied' | 'failed'>()

  // The menu closes as the link is copied, so the page says it worked
  const onCopy = () => {
    copyPageLink().then(
      () => setCopied('copied'),
      () => setCopied('failed'),
    )
  }

  useEffect(() => {
    if (copied !== 'copied') return
    const timer = setTimeout(() => setCopied(undefined), COPIED_FOR_MS)
    return () => clearTimeout(timer)
  }, [copied])

  return { copied, onCopy }
}
