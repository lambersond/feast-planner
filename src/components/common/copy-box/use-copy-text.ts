import { useEffect, useRef, useState } from 'react'
import type { CopyState } from './types'

// How long a button says it copied
const COPIED_MS = 3000

/**
 * Copies text to the clipboard, and says whether it was copied, for a few
 * seconds, or the browser wouldn't let it be, until the next try. `copy`
 * answers whether it was copied.
 */
export function useCopyText() {
  const [state, setState] = useState<CopyState>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async (text: string) => {
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      setState('failed')
      return false
    }
    setState('copied')
    timer.current = setTimeout(() => setState('idle'), COPIED_MS)
    return true
  }

  return { state, copy }
}
