import { type SyntheticEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useCopyText } from './use-copy-text'

/**
 * Copies `text` to the clipboard, or, when the browser won't let it be,
 * opens the disclosure that shows it in a CopyBox, which takes the focus,
 * selecting it all, to copy by hand. The disclosure opens and closes as the
 * person toggles it too.
 */
export function useCopyOrShow(text: string) {
  const { state, copy: copyText } = useCopyText()
  const [shown, setShown] = useState(false)
  const boxRef = useRef<HTMLTextAreaElement>(null)

  const copy = async () => {
    if (await copyText(text)) return
    // Shown first, so it can take the focus, which selects it all
    flushSync(() => setShown(true))
    boxRef.current?.focus()
  }

  const onToggle = (event: SyntheticEvent<HTMLDetailsElement>) =>
    setShown(event.currentTarget.open)

  return { state, copy, shown, onToggle, boxRef }
}
