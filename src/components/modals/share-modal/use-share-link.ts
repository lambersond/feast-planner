import { useEffect, useState } from 'react'
import { linkTo } from './utils'
import { errorMessage } from '@/utils/error-message'
import { fetchShareLink, stopShareLink } from '@/utils/share-api'
import type { Copied, ShareLinkState } from './types'

/**
 * The person's link to share a copy of a recipe, got as the dialog opens:
 * the one that still works, or a new one. It can be copied, handed to an
 * app where the browser can, and stopped, after which a new one can be made.
 */
export function useShareLink(recipe: { id: number; title: string }) {
  const [state, setState] = useState<ShareLinkState>({ step: 'loading' })
  // Counts each time a link is asked for, so asking again fetches again
  const [asked, setAsked] = useState(0)
  const [stopping, setStopping] = useState(false)
  const [problem, setProblem] = useState<string>()
  const [copied, setCopied] = useState<Copied>()

  useEffect(() => {
    let cancelled = false
    fetchShareLink(recipe.id).then(
      ({ path, expiresAt }) => {
        if (!cancelled)
          setState({ step: 'shown', url: linkTo(path), expiresAt })
      },
      (error: unknown) => {
        if (cancelled) return
        const message = errorMessage(error, 'The link couldn’t be made.')
        setState({ step: 'failed', message })
      },
    )
    return () => {
      cancelled = true
    }
  }, [recipe.id, asked])

  /** Asks for a link again: a new one once stopped, or after a failure. */
  const askAgain = () => {
    setState({ step: 'loading' })
    setAsked(count => count + 1)
  }

  const copy = () => {
    if (state.step !== 'shown') return
    navigator.clipboard.writeText(state.url).then(
      () => setCopied('copied'),
      () => setCopied('failed'),
    )
  }

  const share = () => {
    if (state.step !== 'shown') return
    // Closing the share sheet without choosing an app rejects it, as it should
    navigator.share({ title: recipe.title, url: state.url }).catch(() => {})
  }

  const stop = async () => {
    setStopping(true)
    setProblem(undefined)
    try {
      await stopShareLink(recipe.id)
      setCopied(undefined)
      setState({ step: 'stopped' })
    } catch (error) {
      setProblem(errorMessage(error, 'Sharing couldn’t be stopped.'))
    } finally {
      setStopping(false)
    }
  }

  return {
    state,
    stopping,
    problem,
    copied,
    canShareOut: typeof navigator.share === 'function',
    askAgain,
    copy,
    share,
    stop,
  }
}
