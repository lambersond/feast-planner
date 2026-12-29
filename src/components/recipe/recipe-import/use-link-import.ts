import {
  type ChangeEvent,
  type ClipboardEvent,
  type SubmitEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { importedFromServer } from '../utils/server-recipe'
import { looksLikeRecipe } from './paste-reader/find-recipe'
import { noticeWords } from './paste-reader/messages'
import { importFailure, isTextNotLink } from './utils'
import { TOUCH } from '@/constants'
import { useMediaQuery } from '@/hooks/use-media-query'
import { isAssistantChatLink } from '@/utils/chat-link'
import { failureMessage } from '@/utils/error-message'
import { findLink } from '@/utils/find-link'
import type { PasteOpening } from './paste-reader/types'
import type { Failure, ImportedRecipe, LinkImport } from './types'
import type { ServerImportedRecipe } from '../utils/types'

// How long a page is read before saying the browser can read a slow one
const SLOW_MS = 8000

// The import's answer, or undefined when it isn't JSON
async function bodyOf(response: Response) {
  try {
    return (await response.json()) as Record<string, unknown>
  } catch {
    return
  }
}

// A chat with an AI assistant has no recipe to read, so isn't fetched
function chatLinkFailure(): Failure {
  const { title, body } = noticeWords('chat-link')
  return { message: `${title} ${body}` }
}

/**
 * Reads a recipe from a link: the link typed so far, whether it's being read
 * and for a while, and why it couldn't be. Submitting the link or pasting
 * one starts it. A failure puts the focus back in the link field on a
 * computer, and on why it failed on a phone or tablet, where the keyboard
 * would cover that.
 *
 * A link to a chat with an AI assistant is never fetched. With `openPaste`,
 * it opens the paste box instead, which says to copy the answer, and so
 * does a recipe pasted or put into the link field, which the box reads.
 */
export function useLinkImport(
  onImported: (result: ImportedRecipe) => void,
  openPaste?: (opening: PasteOpening) => void,
): LinkImport {
  const [url, setUrl] = useState('')
  const [failure, setFailure] = useState<Failure>()
  const [importing, setImporting] = useState(false)
  // Still importing after a while, as with a slow site
  const [slow, setSlow] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const touch = useMediaQuery(TOUCH)

  useEffect(() => {
    if (!importing) return
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [importing])

  const fail = (reason: Failure) => {
    // Shown first, so it's there to take the focus
    flushSync(() => setFailure(reason))
    const target = touch ? alertRef.current : inputRef.current
    target?.focus()
  }

  const runImport = async (text: string) => {
    if (importing) return

    const link = findLink(text)
    if (!link) {
      fail({
        message:
          'That doesn’t look like a link. Copy the address of the recipe page.',
      })
      return
    }

    if (isAssistantChatLink(link)) {
      if (openPaste) {
        setUrl('')
        setFailure(undefined)
        openPaste({ notice: 'chat-link' })
      } else {
        fail(chatLinkFailure())
      }
      return
    }

    setUrl(link)
    setImporting(true)
    setSlow(false)
    setFailure(undefined)
    try {
      const response = await fetch('/api/recipe/import', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: link }),
      })
      const body = await bodyOf(response)
      setImporting(false)
      if (body && response.ok) {
        onImported(importedFromServer(body as ServerImportedRecipe))
      } else {
        fail(importFailure(response.status, body, link))
      }
    } catch (error) {
      setImporting(false)
      fail({
        message: failureMessage(
          error,
          'Feast Planner couldn’t be reached. Check your connection.',
        ),
      })
    }
  }

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    void runImport(url)
  }

  // Pasting a link, or a share message with one in it, starts the import.
  // A recipe pasted here is read in the paste box instead.
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text')
    if (openPaste && looksLikeRecipe(pasted)) {
      event.preventDefault()
      openPaste({ text: pasted })
      return
    }
    if (!findLink(pasted)) return
    event.preventDefault()
    void runImport(pasted)
  }

  // A recipe put here without a paste, such as dropped in, has lost its
  // line breaks to the field, so it's pasted into the paste box again
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target
    if (openPaste && isTextNotLink(value)) {
      setUrl('')
      openPaste({ notice: 'pasted-in-link' })
      return
    }
    setUrl(value)
  }

  const clear = () => {
    setUrl('')
    setFailure(undefined)
    setSlow(false)
  }

  return {
    url,
    failure,
    importing,
    slow,
    inputRef,
    alertRef,
    onSubmit,
    onPaste,
    onChange,
    clear,
  }
}
