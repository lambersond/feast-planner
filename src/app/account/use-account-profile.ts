import { useEffect, useState } from 'react'
import type { MeResponse } from './types'

/** The person's name, picture and recipe counts, once they've loaded. */
export function useAccountProfile() {
  const [data, setData] = useState<MeResponse>()

  useEffect(() => {
    async function fetchData() {
      const response = await fetch('/api/user/me', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      })
      // Nothing to show when it fails, rather than its error as counts
      if (!response.ok) return
      setData(await response.json())
    }
    void fetchData()
  }, [])

  return data
}
