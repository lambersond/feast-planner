import { useRef, useState } from 'react'
import { previewRelabel, relabelRecipes } from './relabel-api'
import { errorMessage } from '@/utils/error-message'
import type { OnRelabeled, RelabelPreview } from './types'
import type { RelabelData } from '@/schemas/recipe-schema'

/**
 * The change to labels being reviewed: what it would do, as the server's dry
 * run says, asked for with `review`, and making it once confirmed, which
 * calls `onChanged`. `drop` forgets it, as on going back. A dry run that
 * answers after a later one was asked for is ignored.
 */
export function useRelabel(onChanged: OnRelabeled) {
  const [change, setChange] = useState<RelabelData>()
  const [preview, setPreview] = useState<RelabelPreview>({ status: 'loading' })
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string>()
  // Counts the dry runs asked for, so only the latest one's answer shows
  const asked = useRef(0)

  const ask = (next: RelabelData) => {
    const request = ++asked.current
    setPreview({ status: 'loading' })
    previewRelabel(next).then(
      counts => {
        if (asked.current === request) setPreview({ status: 'ready', counts })
      },
      (error: unknown) => {
        if (asked.current !== request) return
        const message = errorMessage(error, 'The recipes couldn’t be counted.')
        setPreview({ status: 'failed', message })
      },
    )
  }

  const review = (next: RelabelData) => {
    setChange(next)
    setFailure(undefined)
    ask(next)
  }

  const retry = () => {
    if (change) ask(change)
  }

  // What a dry run answers meanwhile isn't shown, as the next review counts
  // again
  const drop = () => setChange(undefined)

  const confirm = async () => {
    if (!change) return
    setSaving(true)
    setFailure(undefined)
    try {
      onChanged(change, await relabelRecipes(change))
    } catch (error) {
      setFailure(errorMessage(error, 'The labels couldn’t be changed.'))
      setSaving(false)
    }
  }

  return { change, preview, saving, failure, review, retry, drop, confirm }
}
