import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { errorMessage } from '@/utils/error-message'
import { stopSharedLink } from '@/utils/share-api'

/**
 * Stopping a share link from its page, for whoever made it, which then shows
 * the link turned off, as it is for anyone who opens it now.
 */
export function useStopLink(token: string) {
  const router = useRouter()
  const [stopping, setStopping] = useState(false)
  const [problem, setProblem] = useState<string>()

  const stop = async () => {
    setStopping(true)
    setProblem(undefined)
    try {
      await stopSharedLink(token)
      // Still stopping until the page shows it's off
      router.refresh()
    } catch (error) {
      setProblem(errorMessage(error, 'Sharing couldn’t be stopped.'))
      setStopping(false)
    }
  }

  return { stopping, problem, stop }
}
