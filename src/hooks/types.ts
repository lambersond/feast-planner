import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  HouseholdState,
  PlannedMeal,
  RecentMeal,
  RecipeSummary,
} from '@/schemas/types'
import type { SwipeSample } from '@/utils/types'
import type { Dispatch, SetStateAction } from 'react'

/**
 * The modals that can be opened, by name, with the props each takes. The
 * modals' registry adds them, so opening one is checked against its props
 * without hooks depending on the modals themselves.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- the registry fills it in
export interface ModalPropsByName {}

export type ModalName = keyof ModalPropsByName

export type OpenModal = { props: object; instance: number }

export type ModalState = Partial<Record<ModalName, OpenModal>>

export type ModalAction =
  | { type: 'open'; modal: ModalName; props: object }
  | { type: 'close'; modal: ModalName }

export type PlannedMealsStatus = 'idle' | 'loading' | 'ready' | 'error'

export type PlannedMealsApi = {
  setMeals: Dispatch<SetStateAction<PlannedMeal[]>>
  setHistory: Dispatch<SetStateAction<RecentMeal[]>>
  setStatus: Dispatch<SetStateAction<PlannedMealsStatus>>
  setScope: Dispatch<SetStateAction<PlanScopeName | undefined>>
  /** Counts changes made here, so a load that overlaps one can be dropped. */
  changes: { count: number }
  /** The plan the meals shown are from, as it is between renders. */
  shown: { scope?: PlanScopeName }
}

export type RecipesStatus = 'idle' | 'loading' | 'ready' | 'error'

export type RecipesApi = {
  setRecipes: Dispatch<SetStateAction<RecipeSummary[]>>
  setStatus: Dispatch<SetStateAction<RecipesStatus>>
}

export type LoadedHousehold =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; state: HouseholdState }

/** A touch on the panels, followed to see whether it's a swipe. */
export type TabSwipe = {
  pointerId: number
  /** Where it began. */
  startX: number
  startY: number
  /** Once it's moved far enough sideways to be a swipe, not a scroll. */
  sideways: boolean
  /** Where it's been, for how fast it's going. */
  samples: SwipeSample[]
}

export type TabSwipeOptions<T> = {
  tabs: readonly T[]
  /** The tab shown. */
  tab: T
  /** Whether a finger swipes, as on phones, where they're shown one at a time. */
  enabled: boolean
  /**
   * Whether nothing moves past the first and last, rather than giving a
   * little.
   */
  stillAtEnds?: boolean
  /** Shows the tab swiped to, as choosing it does. */
  onSwipe: (tab: T) => void
}
