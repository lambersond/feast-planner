import { type ReactNode, useEffect, useState } from 'react'
import {
  MealHistoryContext,
  PlannedMealsApiContext,
  PlannedMealsContext,
  PlannedMealsScopeContext,
  PlannedMealsStatusContext,
} from '@/hooks/planned-meals-context'
import type { PlannedMealsApi, PlannedMealsStatus } from '@/hooks/types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { PlannedMeal, RecentMeal } from '@/schemas/types'

export function PlannedMealsProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [meals, setMeals] = useState<PlannedMeal[]>([])
  const [history, setHistory] = useState<RecentMeal[]>([])
  const [status, setStatus] = useState<PlannedMealsStatus>('idle')
  const [scope, setScope] = useState<PlanScopeName>()
  const [api] = useState<PlannedMealsApi>(() => ({
    setMeals,
    setHistory,
    setStatus,
    setScope,
    changes: { count: 0 },
    shown: {},
  }))

  useEffect(() => {
    api.shown.scope = scope
  }, [api, scope])

  return (
    <PlannedMealsContext.Provider value={meals}>
      <MealHistoryContext.Provider value={history}>
        <PlannedMealsStatusContext.Provider value={status}>
          <PlannedMealsScopeContext.Provider value={scope}>
            <PlannedMealsApiContext.Provider value={api}>
              {children}
            </PlannedMealsApiContext.Provider>
          </PlannedMealsScopeContext.Provider>
        </PlannedMealsStatusContext.Provider>
      </MealHistoryContext.Provider>
    </PlannedMealsContext.Provider>
  )
}
