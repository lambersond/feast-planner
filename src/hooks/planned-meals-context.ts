import { createContext } from 'react'
import type { PlannedMealsApi, PlannedMealsStatus } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { PlannedMeal, RecentMeal } from '@/schemas/types'

export const PlannedMealsContext = createContext<PlannedMeal[]>([])
export const MealHistoryContext = createContext<RecentMeal[]>([])
export const PlannedMealsStatusContext =
  createContext<PlannedMealsStatus>('idle')
export const PlannedMealsScopeContext = createContext<
  PlanScopeName | undefined
>(undefined)
export const PlannedMealsApiContext = createContext<PlannedMealsApi>({
  setMeals: () => [],
  setHistory: () => [],
  setStatus: () => 'idle',
  setScope: () => {},
  changes: { count: 0 },
  shown: {},
})
