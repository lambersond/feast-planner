import { useId } from 'react'
import { Check, ClipboardPaste, Copy, Lock } from 'lucide-react'
import { Alert, Button } from '@/components/common'
import { CopyBox, useCopyOrShow } from '@/components/common/copy-box'
import { useModals } from '@/hooks/use-modals'
import type { NewIdeasProps } from './types'

/**
 * Ideas beyond the person's recipes, from their own AI assistant: copy the
 * pantry, as a prompt made in the browser, into a chat with it, and paste
 * the recipe it writes back through Add a recipe, which opens at its AI
 * assistant way. Feast Planner sends the pantry to no AI: it goes only to
 * the clipboard, or to a box to copy by hand when the browser won't copy
 * it, which also shows what's copied.
 */
export function NewIdeas({ prompt, onSaved }: Readonly<NewIdeasProps>) {
  const headingId = useId()
  const boxId = useId()
  const { openModal } = useModals()
  const pantry = useCopyOrShow(prompt)
  const copied = pantry.state === 'copied'

  return (
    <section
      aria-labelledby={headingId}
      className='flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border-dark px-4 py-4'
    >
      <h3 id={headingId} className='font-semibold'>
        Want new ideas?
      </h3>
      <p className='text-text-secondary'>
        Ask your own AI assistant. Copy your pantry, paste it into a chat with
        ChatGPT, Claude, Gemini or any assistant you use, and pick an idea. It
        writes the recipe out for you to paste into Feast Planner.
      </p>
      <ol className='flex list-decimal flex-col gap-1 pl-5 text-text-secondary'>
        <li>Copy your pantry and paste it into a chat with your assistant.</li>
        <li>Pick an idea and tell it how many servings.</li>
        <li>Copy its answer and paste it here.</li>
      </ol>
      <div className='flex flex-wrap gap-2'>
        <Button
          variant='secondary'
          icon={copied ? Check : Copy}
          onClick={pantry.copy}
        >
          {copied ? 'Copied' : 'Copy pantry for your AI'}
        </Button>
        <Button
          variant='secondary'
          icon={ClipboardPaste}
          onClick={() =>
            openModal('RecipeModal', { way: 'assistant', onSaved })
          }
        >
          Paste a recipe
        </Button>
      </div>
      {pantry.state === 'failed' && (
        <Alert tone='warning'>
          Your browser didn’t let Feast Planner copy your pantry. Copy it from
          the box below.
        </Alert>
      )}
      <details
        open={pantry.shown}
        onToggle={pantry.onToggle}
        className='w-full'
      >
        <summary className='min-h-11 cursor-pointer py-3 text-sm font-medium text-primary'>
          Show what’s copied
        </summary>
        <CopyBox
          ref={pantry.boxRef}
          name={boxId}
          label='Your pantry for your AI'
          text={prompt}
        />
      </details>
      <p className='flex gap-2 text-xs text-text-secondary'>
        <Lock aria-hidden className='mt-0.5 size-3.5 shrink-0' />
        <span>
          This runs on your own assistant. Feast Planner doesn’t send your
          pantry to any AI. It goes only where you paste it.
        </span>
      </p>
      <p role='status' className='sr-only'>
        {copied ? 'Pantry copied.' : ''}
      </p>
    </section>
  )
}
