import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  canAddChromeExtension,
  chromeExtensionUrl,
} from '@/utils/chrome-extension'

// What browser this is doesn't change while the page is open
const stop = () => {}
const subscribe = () => stop

/**
 * Whether the Save to Feast Planner extension is installed. Its script on
 * this site answers when asked, and says so on its own once it's added.
 */
export function useExtensionInstalled() {
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.source === globalThis.window &&
        event.data?.type === 'feast-planner:extension'
      ) {
        setInstalled(true)
      }
    }
    globalThis.addEventListener('message', onMessage)
    globalThis.postMessage(
      { type: 'feast-planner:extension?' },
      globalThis.location.origin,
    )
    return () => globalThis.removeEventListener('message', onMessage)
  }, [])

  return installed
}

// The extension's script answers as soon as it's asked, so a moment without
// an answer means it isn't installed
const ANSWER_MS = 500

/**
 * Whether the Save to Feast Planner extension is installed, or undefined
 * while it may still be about to answer, for what's only right once it's
 * known, such as offering to add it.
 */
export function useExtensionCheck() {
  const installed = useExtensionInstalled()
  const [waited, setWaited] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), ANSWER_MS)
    return () => clearTimeout(timer)
  }, [])

  if (installed) return true
  return waited ? false : undefined
}

/**
 * The extension's Chrome Web Store page when this browser can add it, as
 * Chrome on a computer can, and it's published.
 */
export function useChromeExtensionUrl() {
  const canAdd = useSyncExternalStore(
    subscribe,
    canAddChromeExtension,
    () => false,
  )
  return canAdd ? chromeExtensionUrl() : undefined
}
