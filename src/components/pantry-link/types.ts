import type { PantryFrom } from '@/utils/types'

export type PantryLinkProps = {
  /**
   * The page it's on, which the pantry links back to; the shopping list
   * without one.
   */
  from?: PantryFrom
}
