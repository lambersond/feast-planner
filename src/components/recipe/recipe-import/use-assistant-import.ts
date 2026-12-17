import { type SyntheticEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { RECIPE_PROMPT } from './paste-reader/recipe-prompt'
import { useCopyText } from './use-copy-text'
import type { PasteRecipe } from './types'

/**
 * The AI assistant section's own state: copying the recipe prompt, which
 * opens it to copy by hand when the browser won't let it be copied, and
 * the focus going back to "Paste a recipe" when the paste box closes.
 */
export function useAssistantImport(paste: PasteRecipe) {
  const { state: copyState, copy } = useCopyText()
  const [promptShown, setPromptShown] = useState(false)
  const promptRef = useRef<HTMLTextAreaElement>(null)
  const pasteRef = useRef<HTMLButtonElement>(null)

  const copyPrompt = async () => {
    if (await copy(RECIPE_PROMPT)) return
    // Shown first, so it can take the focus, which selects it all
    flushSync(() => setPromptShown(true))
    promptRef.current?.focus()
  }

  const onPromptToggle = (event: SyntheticEvent<HTMLDetailsElement>) =>
    setPromptShown(event.currentTarget.open)

  // Back where it was opened from, once that's on the page again
  const closePaste = () => {
    flushSync(paste.close)
    pasteRef.current?.focus()
  }

  return {
    copyState,
    copyPrompt,
    promptShown,
    onPromptToggle,
    promptRef,
    pasteRef,
    closePaste,
  }
}
