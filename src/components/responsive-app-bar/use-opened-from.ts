import { useLayoutEffect, useState } from 'react'
import { backTo } from '@/utils/meal-page'
import type { MealPageFrom } from '@/utils/types'

/**
 * Where the page at `path` says it was opened from, as a meal's page's
 * address does, read in the browser once the address is the page's, before
 * it's painted. Nothing on the server.
 */
export function useOpenedFrom(path: string) {
  const [from, setFrom] = useState<MealPageFrom>()

  useLayoutEffect(() => {
    const query = new URLSearchParams(globalThis.location.search)
    setFrom(backTo(query.get('from')))
  }, [path])

  return from
}
