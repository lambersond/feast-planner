import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { bannerMessage } from './utils'
import { useOffline, useSavedAt } from '@/hooks/use-connectivity'
import { useOutboxView } from '@/hooks/use-outbox'

// The shopping list's page, and the API it loads its lists from
const LIST_PAGE = '/shopping-list'
const LIST_API = '/api/shopping-list'

// How long it's said that changes were sent, and, for longer, that some
// couldn't be applied
const SYNCED_MS = 5000
const DROPPED_MS = 10_000

/**
 * What the banner under the app bar says, as the connection, the shopping
 * list's changes waiting, and what became of those sent, change.
 */
export function useOfflineBanner() {
  const offline = useOffline()
  const listSavedAt = useSavedAt(LIST_API)
  const onList = usePathname() === LIST_PAGE
  const userId = useSession().data?.user?.id
  const { changes, sent } = useOutboxView()
  // The count of the last changes sent whose message has gone
  const [said, setSaid] = useState(0)

  useEffect(() => {
    if (!sent) return
    const timer = setTimeout(
      () => setSaid(sent.count),
      sent.dropped > 0 ? DROPPED_MS : SYNCED_MS,
    )
    return () => clearTimeout(timer)
  }, [sent])

  return bannerMessage({
    offline,
    listSavedAt: onList ? listSavedAt : undefined,
    waiting: changes.filter(change => change.userId === userId).length,
    justSent: sent && sent.count !== said ? sent : undefined,
    now: new Date(),
  })
}
