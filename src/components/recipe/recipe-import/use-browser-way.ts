import { useChromeExtensionUrl, useExtensionCheck } from '@/hooks/use-extension'
import type { BrowserWay } from './types'

/**
 * The way this browser can read a page itself. Until the extension has had a
 * moment to answer it's the bookmark, which works anywhere, rather than
 * offering to add an extension that may be installed.
 */
export function useBrowserWay(): BrowserWay {
  const installed = useExtensionCheck()
  const storeUrl = useChromeExtensionUrl()

  if (installed) return { kind: 'extension' }
  if (storeUrl && installed === false) {
    return { kind: 'add-extension', storeUrl }
  }
  return { kind: 'bookmark' }
}
