import { useId, useRef } from 'react'
import { Check, Copy, Lock } from 'lucide-react'
import { AllWaysButton } from './all-ways-button'
import { PROMPT_COPIED } from './constants'
import { CopyBox } from './copy-box'
import { PastePanel } from './paste-panel'
import { RECIPE_PROMPT } from './paste-reader/recipe-prompt'
import { useArrivalFocus } from './use-arrival-focus'
import { useAssistantImport } from './use-assistant-import'
import { Alert, Button } from '@/components/common'
import type { AssistantImportProps } from './types'

const STEP = 'flex gap-3'
const NUMBER =
  'grid size-7 shrink-0 place-items-center rounded-full border border-border-dark text-sm font-extrabold text-primary'
const STEP_BODY = 'flex min-w-0 flex-1 flex-col items-start gap-2.5'

/**
 * A recipe written with the person's own AI assistant, such as ChatGPT,
 * Claude or Gemini, in two steps: copy our prompt into a chat with it and
 * tell it the recipe, then paste its answer back, which is read in the
 * browser. Feast Planner sends nothing to any AI. The heading takes the
 * focus on arrival, unless the paste box already says something, which
 * then has it.
 */
export function AssistantImport({
  paste,
  linkReading,
  onAllWays,
}: Readonly<AssistantImportProps>) {
  const headingId = useId()
  const promptId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const { copyState, copyPrompt, promptShown, onPromptToggle, promptRef } =
    useAssistantImport()
  const copied = copyState === 'copied'
  const said = paste.outcome ?? paste.notice
  useArrivalFocus(() => (said ? undefined : headingRef.current))

  return (
    <div className='flex flex-col gap-3'>
      <AllWaysButton disabled={linkReading} onClick={onAllWays} />
      <section aria-labelledby={headingId} className='flex flex-col gap-4'>
        <h3
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className='text-xl font-bold outline-none'
        >
          Your AI assistant
        </h3>
        <ol className='flex flex-col gap-5'>
          <li className={STEP}>
            <span aria-hidden className={NUMBER}>
              1
            </span>
            <div className={STEP_BODY}>
              <p className='text-sm text-text-secondary'>
                Copy our prompt into a chat with ChatGPT, Claude, Gemini or any
                assistant. Then tell it your recipe.
              </p>
              <Button
                variant='secondary'
                icon={copied ? Check : Copy}
                onClick={copyPrompt}
              >
                {copied ? 'Copied' : 'Copy recipe prompt'}
              </Button>
              {copyState === 'failed' && (
                <Alert tone='warning'>
                  Your browser didn’t let Feast Planner copy the prompt. Copy it
                  from the box below.
                </Alert>
              )}
              <details
                open={promptShown}
                onToggle={onPromptToggle}
                className='w-full'
              >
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
            </div>
          </li>
          <li className={STEP}>
            <span aria-hidden className={NUMBER}>
              2
            </span>
            <div className={STEP_BODY}>
              <PastePanel paste={paste} />
            </div>
          </li>
        </ol>
        <p className='flex gap-2 text-xs text-text-secondary'>
          <Lock aria-hidden className='mt-0.5 size-3.5 shrink-0' />
          <span>
            It runs on your own assistant. Feast Planner reads the paste in your
            browser and sends it to no AI.
          </span>
        </p>
        <p role='status' className='sr-only'>
          {copied ? PROMPT_COPIED : ''}
        </p>
      </section>
    </div>
  )
}
