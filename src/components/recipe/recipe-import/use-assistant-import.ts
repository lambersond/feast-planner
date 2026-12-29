import { type SyntheticEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { RECIPE_PROMPT } from './paste-reader/recipe-prompt'
import { useCopyText } from './use-copy-text'

/**
 * The AI assistant way's own state: copying the recipe prompt, which opens
 * it to copy by hand when the browser won't let it be copied.
 */
export function useAssistantImport() {
  const { state: copyState, copy } = useCopyText()
  const [promptShown, setPromptShown] = useState(false)
  const promptRef = useRef<HTMLTextAreaElement>(null)

  const copyPrompt = async () => {
    if (await copy(RECIPE_PROMPT)) return
    // Shown first, so it can take the focus, which selects it all
    flushSync(() => setPromptShown(true))
    promptRef.current?.focus()
  }

  const onPromptToggle = (event: SyntheticEvent<HTMLDetailsElement>) =>
    setPromptShown(event.currentTarget.open)

  return {
    copyState,
    copyPrompt,
    promptShown,
    onPromptToggle,
    promptRef,
  }
}
