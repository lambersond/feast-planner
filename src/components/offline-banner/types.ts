/** How the banner looks, by what it says. */
export type BannerTone = 'offline' | 'waiting' | 'synced' | 'dropped'

/** What the banner says, and how it looks. */
export type BannerMessage = { text: string; tone: BannerTone }

/** What the banner says things of. */
export type BannerState = {
  offline: boolean
  /**
   * When the shopping list shown was saved, as a time, on its page, while
   * it's a copy saved before.
   */
  listSavedAt?: number
  /** How many of the shopping list's changes are waiting to be sent. */
  waiting: number
  /** Just after changes were sent: how many couldn't be applied. */
  justSent?: { dropped: number }
  now: Date
}
