import { useEffect, useRef, useState } from 'react'
import { receiptRows } from '../utils'
import type { ReceiptReviewProps } from './types'

/**
 * What was read off a receipt, every row unticked to start, to tick what to
 * keep, and adding that to the pantry. Why an add failed is said, and the
 * ticks stay. Once the panel's closed, which throws all this away, an add
 * on its way isn't waited for.
 */
export function useReceiptReview({
  found,
  onAdd,
  onClose,
}: Readonly<ReceiptReviewProps>) {
  const [ticked, setTicked] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  // Aborted once the panel's closed
  const closed = useRef<AbortSignal>(undefined)

  useEffect(() => {
    const controller = new AbortController()
    closed.current = controller.signal
    return () => controller.abort()
  }, [])

  const rows = receiptRows(found.items)
  const allTicked = rows.length > 0 && ticked.length === rows.length

  const toggle = (id: string) => {
    setTicked(ids =>
      ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id],
    )
  }

  const tickAll = () => {
    setTicked(allTicked ? [] : rows.map(row => row.id))
  }

  // Adds what's ticked, and once it's added, the panel closes, as the
  // pantry's own status line says what was added
  const add = async () => {
    const names = rows
      .filter(row => ticked.includes(row.id))
      .map(row => row.label)
    const signal = closed.current
    setSaving(true)
    setError(undefined)
    const outcome = await onAdd(names)
    if (signal?.aborted) return
    if (outcome.ok) {
      onClose()
      return
    }
    setError(outcome.message)
    setSaving(false)
  }

  return { rows, ticked, allTicked, saving, error, toggle, tickAll, add }
}
