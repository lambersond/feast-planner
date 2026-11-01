import type { PlanScope } from '../household/types'
import type { PlanNoticeMeal } from '@/schemas/types'

export type NewPlanNotice = {
  userId: number
  householdId: number
  actorId: number
  actorName: string
  meals: PlanNoticeMeal[]
}

/** A household's meal plan, as someone in it planned on it. */
export type HouseholdPlan = Extract<PlanScope, { name: 'household' }>
