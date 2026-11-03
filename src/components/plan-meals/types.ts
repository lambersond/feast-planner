import type { MealSlot } from '@/constants'
import type { RecipeSummary } from '@/schemas/types'
import type { MealPlan } from '@/utils/meal-plan-store'
import type { MealTime } from '@/utils/types'
import type { ReactNode } from 'react'

/** How the planner picks meals, and which meals of which days it fills. */
export type MealPlanSettings = Omit<MealPlan, 'picks'>

/** A picked recipe and when to have it. */
export type PickedMeal = MealTime & { recipe: RecipeSummary }

export type PlannerSettingsProps = {
  plan: MealPlanSettings
  /** The chosen tags that still exist on a recipe. */
  tags: string[]
  /** The excluded tags that still exist on a recipe. */
  exclude: string[]
  /** Every tag in use, most used first. */
  allTags: string[]
  /** The first day to fill. */
  start: string
  /** The days to choose from. */
  days: string[]
  now: Date
  onChange: (changes: Partial<MealPlanSettings>) => void
  /** How to pick, shown under the settings. */
  children: ReactNode
}

export type MealFiltersProps = {
  plan: MealPlanSettings
  /** The chosen tags that still exist on a recipe. */
  tags: string[]
  /** The excluded tags that still exist on a recipe. */
  exclude: string[]
  /** Every tag in use, most used first. */
  allTags: string[]
  /** Which meals of which days to fill, shown after how many. */
  schedule?: ReactNode
  onChange: (changes: Partial<MealPlanSettings>) => void
}

export type TagChipsProps = {
  legend: ReactNode
  allTags: string[]
  /** The tags found by a search, when there is one. */
  found?: string[]
  chosen: string[]
  tone: 'include' | 'exclude'
  onToggle: (tag: string) => void
  children?: ReactNode
}

export type ScheduleFieldsProps = {
  slots: MealSlot[]
  /** The first day to fill. */
  start: string
  /** The days to choose from. */
  days: string[]
  now: Date
  onChange: (
    changes: Partial<Pick<MealPlanSettings, 'slots' | 'start'>>,
  ) => void
}

export type PlanSummaryProps = {
  plan: MealPlanSettings
  /** The chosen and skipped tags that still exist on a recipe. */
  tags: string[]
  exclude: string[]
  start: string
  now: Date
  /** Whether the settings show. */
  expanded: boolean
  /** The id of the settings it shows and hides. */
  controls: string
  onToggle: VoidFunction
}

export type MealRowProps = {
  meal: PickedMeal
  /** The days it can move to. */
  days: string[]
  now: Date
  /** Other recipes planned for the same meal, which it would join. */
  sharedWith: string[]
  /** Why it might seem a repeat, such as when it was last had. */
  note?: string
  canSwap: boolean
  onSwap: VoidFunction
  onRemove: VoidFunction
  onMove: (time: Partial<MealTime>) => void
}

export type PicksBarProps = {
  /** How many meals are picked. */
  count: number
  /** The days they're for, such as "Today, Oct 12 to Fri, Oct 16". */
  range?: string
  saving: boolean
  onClear: VoidFunction
  onAdd: VoidFunction
}
