import { useRef, useState } from 'react'
import { errorMessage } from '@/utils/error-message'
import type { ChangePreview, ChangeReviewOptions } from './types'

/**
 * A change being reviewed before it's made, as to labels on many recipes:
 * what it would do, as the server's dry run (`preview`) says, asked for
 * with `review`, and making it (`make`) once confirmed, which calls
 * `onDone`. `drop` forgets it, as on going back. A dry run that answers
 * after a later one was asked for is ignored.
 */
export function useChangeReview<Change, Counts>({
  preview: count,
  make,
  onDone,
  failed,
}: ChangeReviewOptions<Change, Counts>) {
  const [change, setChange] = useState<Change>()
  const [preview, setPreview] = useState<ChangePreview<Counts>>({
    status: 'loading',
  })
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string>()
  // Counts the dry runs asked for, so only the latest one's answer shows
  const asked = useRef(0)

  const ask = (next: Change) => {
    const request = ++asked.current
    setPreview({ status: 'loading' })
    count(next).then(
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

  const review = (next: Change) => {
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
      onDone(change, await make(change))
    } catch (error) {
      setFailure(errorMessage(error, failed))
      setSaving(false)
    }
  }

  return { change, preview, saving, failure, review, retry, drop, confirm }
}
