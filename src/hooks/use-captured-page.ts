import { useEffect, useState } from 'react'
import { type CapturedPage, readCapturedPage } from '@/utils/captured-page'

const STORAGE_KEY = 'feast-planner:page-to-save'

export type Capture =
  | { status: 'reading' }
  | { status: 'none' }
  | { status: 'invalid' }
  | { status: 'ready'; page: CapturedPage }

// For when the browser won't store it, such as in a private window
let taken: string | undefined

/**
 * The page comes in the link, after the #. It's taken out of the address
 * bar and kept for this tab, so it lasts through signing in.
 */
function takeCapture() {
  const { hash, pathname, search } = globalThis.location
  if (hash.length > 1) {
    taken = hash.slice(1)
    try {
      sessionStorage.setItem(STORAGE_KEY, taken)
    } catch {
      // Too big to keep or not allowed; it's still read now
    }
    // eslint-disable-next-line unicorn/no-null -- no state of its own, as Next.js's docs call it
    globalThis.history.replaceState(null, '', pathname + search)
    return taken
  }

  try {
    return sessionStorage.getItem(STORAGE_KEY) ?? taken
  } catch {
    return taken
  }
}

/** Forgets the page that was sent, once its recipe is read. */
export function forgetCapture() {
  taken = undefined
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing was kept
  }
}

/** The recipe page the bookmarklet sent this tab, if any. */
export function useCapturedPage(): Capture {
  const [capture, setCapture] = useState<Capture>({ status: 'reading' })

  useEffect(() => {
    const data = takeCapture()
    let cancelled = false
    const read = data ? readCapturedPage(data) : Promise.resolve(undefined)
    read.then(page => {
      if (cancelled) return
      if (page) setCapture({ status: 'ready', page })
      else setCapture({ status: data ? 'invalid' : 'none' })
    })

    return () => {
      cancelled = true
    }
  }, [])

  return capture
}
