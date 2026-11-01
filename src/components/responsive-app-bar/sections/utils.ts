import type { LoadedHousehold } from '@/hooks/types'
import type { HouseholdState } from '@/schemas/types'

// The badge on the bell has room for one digit, past which it says "9+"
const MOST_SHOWN = 9

/** Such as "Notifications, 2 new", as the badge on the bell isn't read out. */
export const bellLabel = (count: number) =>
  count > 0 ? `Notifications, ${count} new` : 'Notifications'

/** The badge has room for one digit, or "9+". */
export const badgeText = (count: number) =>
  count > MOST_SHOWN ? `${MOST_SHOWN}+` : String(count)

/** The household's state, once it's loaded. */
export const stateIn = (loaded: LoadedHousehold) =>
  loaded.status === 'ready' ? loaded.state : undefined

/** Invitations are new until they're answered, notices until they're seen. */
export const newCount = (state?: HouseholdState) =>
  state
    ? state.invitations.length +
      state.notices.filter(notice => !notice.seen).length
    : 0

/**
 * Marks these notices seen in what's loaded, but those added to since `at`,
 * or at that moment, as the API does.
 */
export const markSeen =
  (ids: ReadonlySet<number>, at: string) =>
  (state: HouseholdState): HouseholdState => ({
    ...state,
    notices: state.notices.map(notice =>
      ids.has(notice.id) && Date.parse(notice.updatedAt) < Date.parse(at)
        ? { ...notice, seen: true }
        : notice,
    ),
  })
