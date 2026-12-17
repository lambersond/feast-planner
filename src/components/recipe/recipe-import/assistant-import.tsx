import { useId } from 'react'
import { Check, ClipboardPaste, Copy } from 'lucide-react'
import { PROMPT_COPIED } from './constants'
import { CopyBox } from './copy-box'
import { PastePanel } from './paste-panel'
import { RECIPE_PROMPT } from './paste-reader/recipe-prompt'
import { useAssistantImport } from './use-assistant-import'
import { Alert, Button } from '@/components/common'
import type { AssistantImportProps } from './types'

const STEPS =
  'flex list-decimal flex-col gap-1 pl-5 text-sm text-text-secondary'

/**
 * A recipe written with the person's own AI assistant, such as ChatGPT,
 * Claude or Gemini: they copy our prompt into a chat with it, tell it the
 * recipe, and paste its answer back, which is read in the browser.
 * Feast Planner sends nothing to any AI.
 */
export function AssistantImport({
  paste,
  disabled,
}: Readonly<AssistantImportProps>) {
  const headingId = useId()
  const promptId = useId()
  const {
    copyState,
    copyPrompt,
    promptShown,
    onPromptToggle,
    promptRef,
    pasteRef,
    closePaste,
  } = useAssistantImport(paste)
  const copied = copyState === 'copied'

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-3'>
      <div>
        <h3 id={headingId} className='font-semibold'>
          With your AI assistant
        </h3>
        <p className='text-sm text-text-secondary'>
          Tell a recipe to ChatGPT, Claude, Gemini or any assistant you use. Our
          prompt has it ask about anything missing, then write the recipe out
          for you to paste here.
        </p>
      </div>
      <ol className={STEPS}>
        <li>
          Copy the recipe prompt and paste it into a chat with your assistant.
        </li>
        <li>
          Tell it your recipe and answer its questions. You can talk instead of
          typing.
        </li>
        <li>Copy its answer and paste it here.</li>
      </ol>
      <p className='text-xs text-text-secondary'>
        This part runs on your own assistant. Feast Planner reads what you paste
        in your browser and doesn’t send it to any AI.
      </p>

      {paste.open ? (
        <PastePanel paste={paste} disabled={disabled} onClose={closePaste} />
      ) : (
        <>
          <div className='flex flex-wrap gap-2'>
            <Button
              variant='secondary'
              icon={copied ? Check : Copy}
              disabled={disabled}
              onClick={copyPrompt}
            >
              {copied ? 'Copied' : 'Copy recipe prompt'}
            </Button>
            <Button
              ref={pasteRef}
              variant='secondary'
              icon={ClipboardPaste}
              disabled={disabled}
              onClick={paste.start}
            >
              Paste a recipe
            </Button>
          </div>
          {copyState === 'failed' && (
            <Alert tone='warning'>
              Your browser didn’t let Feast Planner copy the prompt. Copy it
              from the box below.
            </Alert>
          )}
          <details open={promptShown} onToggle={onPromptToggle}>
            <summary className='min-h-11 cursor-pointer py-3 text-sm font-medium text-primary'>
              Show the prompt
            </summary>
            <CopyBox
              ref={promptRef}
              name={promptId}
              label='Recipe prompt'
              text={RECIPE_PROMPT}
            />
          </details>
        </>
      )}
      <p role='status' className='sr-only'>
        {copied ? PROMPT_COPIED : ''}
      </p>
    </section>
  )
}
