import type { ReactNode, Ref } from 'react'

/** What a caller's ref on the tabs does: focus the chosen tab, as Tab would. */
export type SegmentedTabsHandle = { focus: VoidFunction }

export type SegmentedTabsProps<T extends string> = {
  /** What the tabs are for, such as "Recipe". */
  label: string
  /** What each tab's id, and its panel's, starts with (`tabId`, `panelId`). */
  id: string
  /** The tabs, in order. */
  tabs: readonly T[]
  /** What each tab says, as text or with more, such as a dot. */
  labels: Readonly<Record<T, ReactNode>>
  chosen: T
  /** Chooses a tab, from a click or a key. */
  onChoose: (tab: T) => void
  /** The id of what describes every tab, while something does. */
  describedBy?: string
  ref?: Ref<SegmentedTabsHandle>
}
