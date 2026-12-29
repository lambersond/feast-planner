import { useLayoutEffect, useState } from 'react'
import { pantryBack } from '@/utils/pantry-page'

/**
 * Where the pantry links back to: the page its address says it was opened
 * from, read in the browser before it's painted, or else the shopping
 * list, as on the server.
 */
export function useBackLink() {
  const [back, setBack] = useState(pantryBack())

  useLayoutEffect(() => {
    const query = new URLSearchParams(globalThis.location.search)
    setBack(pantryBack(query.get('from')))
  }, [])

  return back
}
