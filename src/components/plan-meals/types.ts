import type { MealSlot } from '@/constants'
import type { RecipeSummary } from '@/schemas/types'
import type { MealPlan } from '@/utils/meal-plan-store'
import type { MealTime } from '@/utils/types'
import type { ReactNode, RefObject } from 'react'

/** How the planner picks meals, and which meals of which days it fills. */
export type MealPlanSettings = Omit<MealPlan, 'picks'>

/** How much what's in the pantry counts as recipes are picked. */
export type PantryStrength = MealPlan['pantry']

/**
 * Where counting the recipes against the pantry is: nothing to count, with
 * only what's always here, whatever the stop; not counted, at Not at all;
 * checking; not checked, as the pantry or the recipes failed to load, or
 * for want of a connection; or counted.
 */
export type PantryStatus = 'empty' | 'off' | 'checking' | 'unchecked' | 'ready'

/** A picked recipe and when to have it. */
export type PickedMeal = MealTime & { recipe: RecipeSummary }

export type PlannerSettingsProps = {
  /** The settings as they apply: with an empty pantry, it counts not at all. */
  plan: MealPlanSettings
  /** Whether the pantry has only what's always here, so it can't count. */
  pantryEmpty: boolean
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
  /** The settings as they apply: with an empty pantry, it counts not at all. */
  plan: MealPlanSettings
  /** Whether the pantry has only what's always here, so it can't count. */
  pantryEmpty: boolean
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

export type PantrySliderProps = {
  /** The stop shown: Not at all with an empty pantry. */
  value: PantryStrength
  /** Whether the pantry has only what's always here, so it can't count. */
  empty: boolean
  onChange: (pantry: PantryStrength) => void
}

export type PickPanelProps = {
  /** Given to the button that picks meals, so focus can go back to it. */
  buttonRef: RefObject<HTMLButtonElement | null>
  /** Whether there are picks already, so it picks again. */
  again: boolean
  disabled: boolean
  /** What it picks from, or why it can't pick yet. */
  line: string
  /** What isn't counted, once the pantry is, or that it couldn't be checked. */
  notes: string[]
  onPick: VoidFunction
  /** Checks the pantry again, when it couldn't be: Try again shows only then. */
  onRetry?: VoidFunction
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
  /** The settings as they apply: with an empty pantry, it counts not at all. */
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
  /**
   * What the pantry has of it, while the pantry counts and it uses something
   * at home, as "7 of 9 at home · Missing dried oregano and lemon juice".
   */
  pantryNote?: string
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
