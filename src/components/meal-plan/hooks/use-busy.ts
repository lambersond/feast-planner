import { useState } from 'react'

/**
 * What's being worked on right now, such as the meals being marked cooked,
 * with what keeps one of them in it while its work runs.
 */
export function useBusy<T>() {
  const [busy, setBusy] = useState<ReadonlySet<T>>(new Set())

  const whileBusy = async (item: T, work: () => Promise<void>) => {
    setBusy(current => new Set(current).add(item))
    try {
      await work()
    } finally {
      setBusy(current => {
        const rest = new Set(current)
        rest.delete(item)
        return rest
      })
    }
  }

  return [busy, whileBusy] as const
}
