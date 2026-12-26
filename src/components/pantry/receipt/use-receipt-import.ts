import { useEffect, useRef, useState } from 'react'
import { postPhotos, usePhotoPicker } from '@/components/common'
import type { ReceiptRead } from '@/schemas/types'

const NOT_READ = 'That receipt couldn’t be read. Try again.'

/**
 * The photos of a receipt, made smaller as they're added, and reading it,
 * which gives what was found on it. Why a read failed is said with a way to
 * type what was bought instead. Once the panel's closed, which throws all
 * this away, a read on its way isn't waited for.
 */
export function useReceiptImport() {
  const { photos, preparing, error, setError, add, remove, sendable } =
    usePhotoPicker()
  const [reading, setReading] = useState(false)
  // What the last read that failed said, so Type them in shows with that,
  // and not with what's said of the photos since
  const [readFailure, setReadFailure] = useState<string>()
  const [found, setFound] = useState<ReceiptRead>()
  // Aborted once the panel's closed, for what was found to stop an add too
  const closed = useRef<AbortSignal>(undefined)

  useEffect(() => {
    const controller = new AbortController()
    closed.current = controller.signal
    return () => controller.abort()
  }, [])

  const read = async () => {
    if (!sendable()) return

    const signal = closed.current
    setError(undefined)
    setReading(true)
    const posted = await postPhotos(
      '/api/pantry/receipt',
      photos,
      NOT_READ,
      signal,
    )
    if (signal?.aborted) return
    setReading(false)
    if (posted.ok) {
      setFound(posted.body as ReceiptRead)
      return
    }
    setError(posted.message)
    setReadFailure(posted.message)
  }

  return {
    photos,
    preparing,
    reading,
    error,
    // Whether what's said is why the read failed, which offers Type them in
    failedRead: error !== undefined && error === readFailure,
    found,
    closed,
    add,
    remove,
    read,
  }
}
