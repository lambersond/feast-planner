import { type KeyboardEvent, useId } from 'react'
import { MissingAmounts } from './missing-amounts'
import { PasteChoice } from './paste-choice'
import { PasteProblem } from './paste-problem'
import { AI_DRAFTED_LABEL } from './paste-reader/constants'
import { choiceQuestion, noticeWords } from './paste-reader/messages'
import { useOutcomeInView } from './use-outcome-in-view'
import { Alert, Button, TextArea } from '@/components/common'
import type { PastePanelProps, PasteRecipe } from './types'

// What the box says above the text after reading it
function outcomeOf(paste: PasteRecipe) {
  const { outcome } = paste
  switch (outcome?.kind) {
    case 'problem': {
      return <PasteProblem problem={outcome} onNoteCopied={paste.noteCopied} />
    }
    case 'missing-amounts': {
      return (
        <MissingAmounts
          reading={outcome.reading}
          onAddAmounts={paste.addAmountsMyself}
          onNoteCopied={paste.noteCopied}
        />
      )
    }
    case 'choose': {
      return <PasteChoice choices={outcome.choices} onChoose={paste.choose} />
    }
    default: {
      return
    }
  }
}

// What a screen reader is told as the box changes, and reads with the box:
// why the link field sent the person here, or the question when the paste
// has several recipes. Problems are alerts, which it says anyway.
function spokenOf(paste: PasteRecipe) {
  if (paste.notice) {
    const { title, body } = noticeWords(paste.notice)
    return `${title} ${body}`
  }
  if (paste.outcome?.kind === 'choose') {
    return choiceQuestion(paste.outcome.choices.length - 1)
  }
  return ''
}

/**
 * The box to paste the person's AI assistant's answer into, which reads it
 * as soon as it's pasted, or when asked. What it can't read as it is, it
 * says above the text, which stays. Escape closes the box, not the modal.
 * While a link or photos are read, all but Cancel waits.
 */
export function PastePanel({
  paste,
  disabled,
  onClose,
}: Readonly<PastePanelProps>) {
  const boxId = useId()
  const hintId = useId()
  const spokenId = useId()
  const { boxRef, outcomeRef } = useOutcomeInView(paste.outcome)
  const notice = paste.notice && noticeWords(paste.notice)
  const outcome = outcomeOf(paste)
  const spoken = spokenOf(paste)

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    onClose()
  }

  return (
    <div
      onKeyDown={onKeyDown}
      className='flex flex-col gap-3 rounded-xl border border-border-light p-3'
    >
      <p id={spokenId} role='status' className='sr-only'>
        {spoken}
      </p>
      <fieldset disabled={disabled} className='flex min-w-0 flex-col gap-3'>
        {notice && (
          <Alert tone='info' title={notice.title}>
            <p>{notice.body}</p>
          </Alert>
        )}
        {outcome && (
          <div
            ref={outcomeRef}
            tabIndex={-1}
            className='scroll-mt-3 outline-none'
          >
            {outcome}
          </div>
        )}
        <div>
          <TextArea
            ref={boxRef}
            name={boxId}
            label='Your assistant’s answer'
            autoFocus
            rows={5}
            value={paste.text}
            onChange={event => paste.setText(event.target.value)}
            aria-describedby={spoken ? `${spokenId} ${hintId}` : hintId}
            hideError
            className='max-h-80 min-h-32 field-sizing-content'
          />
          <p id={hintId} className='text-xs text-text-secondary'>
            Paste its whole answer. Anything before or after the recipe is left
            out. The recipe gets the label “{AI_DRAFTED_LABEL}”, which you can
            remove.
          </p>
        </div>
        <Button
          size='lg'
          disabled={!paste.text.trim()}
          onClick={paste.read}
          className='w-full'
        >
          Read recipe
        </Button>
      </fieldset>
      <Button variant='secondary' onClick={onClose} className='self-start'>
        Cancel
      </Button>
    </div>
  )
}
