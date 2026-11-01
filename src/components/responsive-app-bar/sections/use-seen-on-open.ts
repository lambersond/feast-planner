import { useEffect, useRef, useState } from 'react'
import { markSeen } from './utils'
import { updateHouseholdState } from '@/hooks/household-state'
import { markNoticesSeen } from '@/utils/household-api'
import type { HouseholdState, PlanNoticeView } from '@/schemas/types'

/**
 * Marks the notices the panel shows new as seen, with one request once it's
 * open with any, then in what's loaded, so the bell's count drops then.
 * Those new when shown keep their dot while it stays open. When it fails,
 * they stay new, to be marked the next time it's opened.
 */
export function useSeenOnOpen(state?: HouseholdState) {
  const [shownNew, setShownNew] = useState<ReadonlySet<number>>(new Set())
  const asked = useRef(false)
  const unseen = (state?.notices ?? [])
    .filter(notice => !notice.seen)
    .map(notice => notice.id)
    .join(' ')
  const at = state?.noticesAt

  useEffect(() => {
    if (asked.current || !unseen || !at) return
    asked.current = true
    const ids = new Set(unseen.split(' ').map(Number))
    setShownNew(ids)
    markNoticesSeen([...ids], at).then(
      () => updateHouseholdState(markSeen(ids, at)),
      () => {
        // Still new, so they're marked the next time the panel's opened
      },
    )
  }, [unseen, at])

  return (notice: PlanNoticeView) => !notice.seen || shownNew.has(notice.id)
}
