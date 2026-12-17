import { useState } from 'react'
import { toImported } from './paste-reader/messages'
import { readPastedRecipe } from './paste-reader/read-pasted-recipe'
import { cameAtOnce } from './utils'
import type {
  PasteNotice,
  PasteOpening,
  PasteReading,
} from './paste-reader/types'
import type { ImportedRecipe, PasteOutcome, PasteRecipe } from './types'

/**
 * The paste box for a recipe the person's AI assistant wrote: what's in it,
 * and what it read as. It's read in the browser, with no AI. A recipe opens
 * for review, unless its ingredients need amounts first, the paste was more
 * than one recipe, or it can't be read, which the box then says above the
 * text. Text pasted into the blank box is read at once.
 */
export function usePasteRecipe(
  onImported: (result: ImportedRecipe) => void,
): PasteRecipe {
  const [open, setOpen] = useState(false)
  const [text, setTextValue] = useState('')
  const [notice, setNotice] = useState<PasteNotice>()
  const [outcome, setOutcome] = useState<PasteOutcome>()

  // On to the review, or to what the box says first
  const carryOn = (reading: PasteReading) => {
    if (reading.kind !== 'recipe') {
      setOutcome(reading)
      return
    }
    if (reading.missingAmounts.length > 0) {
      setOutcome({ kind: 'missing-amounts', reading })
      return
    }
    setOutcome(undefined)
    onImported(toImported(reading))
  }

  const readText = (value: string) => {
    setNotice(undefined)
    carryOn(readPastedRecipe(value))
  }

  const reset = (value = '', withNotice?: PasteNotice) => {
    setTextValue(value)
    setNotice(withNotice)
    setOutcome(undefined)
  }

  const start = () => {
    reset()
    setOpen(true)
  }

  const close = () => {
    reset()
    setOpen(false)
  }

  // Editing hides what the box said, until it's read again
  const setText = (value: string) => {
    const pasted = cameAtOnce(text, value)
    setTextValue(value)
    setOutcome(undefined)
    if (value.trim()) setNotice(undefined)
    if (pasted) readText(value)
  }

  const openPaste = (opening: PasteOpening) => {
    setOpen(true)
    if ('notice' in opening) {
      reset('', opening.notice)
      return
    }
    reset(opening.text)
    readText(opening.text)
  }

  const choose = (index: number) => {
    if (outcome?.kind !== 'choose') return
    const choice = outcome.choices[index]
    if (choice) carryOn(choice.reading)
  }

  const addAmountsMyself = () => {
    if (outcome?.kind === 'missing-amounts') {
      onImported(toImported(outcome.reading))
    }
  }

  // Ready for the assistant's new answer, which is read as soon as it's
  // pasted. What the box said stays, with that the note was copied.
  const noteCopied = () => setTextValue('')

  return {
    open,
    text,
    notice,
    outcome,
    start,
    close,
    setText,
    read: () => readText(text),
    openPaste,
    choose,
    addAmountsMyself,
    noteCopied,
  }
}
