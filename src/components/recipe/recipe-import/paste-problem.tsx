import { useId } from 'react'
import { Check, Copy } from 'lucide-react'
import { PROMPT_COPIED } from './constants'
import { CopyBox } from './copy-box'
import { NoteAlert } from './note-alert'
import { problemWords, PROMPT_HINT } from './paste-reader/messages'
import { RECIPE_PROMPT } from './paste-reader/recipe-prompt'
import { useCopyText } from './use-copy-text'
import { Button } from '@/components/common'
import type { PasteProblemProps } from './types'

/**
 * Why a paste can't be read as a recipe, and what to do: a message for the
 * assistant to copy, when one helps, and the recipe prompt, when the answer
 * may not have come from it.
 */
export function PasteProblem({
  problem,
  onNoteCopied,
}: Readonly<PasteProblemProps>) {
  const promptId = useId()
  const prompt = useCopyText()
  const { title, body, note, offersPrompt } = problemWords(
    problem.problem,
    problem.usedFormat,
  )

  const copyPrompt = () => void prompt.copy(RECIPE_PROMPT)

  return (
    <NoteAlert
      title={title}
      note={note}
      onNoteCopied={onNoteCopied}
      actions={
        offersPrompt && (
          <Button
            variant='secondary'
            size='sm'
            icon={prompt.state === 'copied' ? Check : Copy}
            onClick={copyPrompt}
            className='min-h-11'
          >
            {prompt.state === 'copied' ? 'Copied' : 'Copy recipe prompt'}
          </Button>
        )
      }
      after={
        <>
          <p role='status' className='sr-only'>
            {prompt.state === 'copied' ? PROMPT_COPIED : ''}
          </p>
          {prompt.state === 'failed' && (
            <CopyBox
              name={promptId}
              label='Recipe prompt'
              text={RECIPE_PROMPT}
            />
          )}
        </>
      }
    >
      <p>{body}</p>
      {offersPrompt && <p>{PROMPT_HINT}</p>}
    </NoteAlert>
  )
}
