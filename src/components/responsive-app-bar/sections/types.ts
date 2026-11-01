import type { PlanNoticeView } from '@/schemas/types'

export type Page = 'meal-plan' | 'week' | 'my-recipes' | 'shopping-list'

export type AppBarItem<T> = {
  key: T
  label: string
  /** A shorter label, for the tabs along the bottom on phones. */
  shortLabel: string
  href: string
}

export type AppBarPages = Record<Page, AppBarItem<Page>>

export type NoticeListProps = {
  notices: PlanNoticeView[]
  isNew: (notice: PlanNoticeView) => boolean
  onOpen: VoidFunction
}
