import { notFound, redirect } from 'next/navigation'
import { MealPage } from '@/components/meal-plan/meal-page'
import { getSessionUserId } from '@/lib/auth'
import { planScopeSchema } from '@/schemas/household-schema'
import { mealAssignmentSchema } from '@/schemas/meal-plan-schema'
import { mealPlanService } from '@/server/meal-plan'
import { backTo, dishIn } from '@/utils/meal-page'
import { mealTitle } from '@/utils/meal-schedule'
import type { MealRouteProps } from './types'
import type { Metadata } from 'next'

// A meal by its day and which meal of the day, as its address has them
const mealTimeSchema = mealAssignmentSchema.pick({ date: true, slot: true })

// The one value a query gives for a name, as a page's searchParams has it
const one = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined

export async function generateMetadata({
  params,
}: MealRouteProps): Promise<Metadata> {
  const time = mealTimeSchema.safeParse(await params)
  const title = time.success ? mealTitle(time.data) : 'Meal not found'
  return {
    title: `${title} | Feast Planner`,
    robots: { index: false, follow: false },
  }
}

/**
 * A meal's page, such as /meals/2026-11-25/dinner: its dishes on the
 * household's plan, or the person's own with ?plan=me, as the API has it,
 * opening on the dish ?dish= names, or its main dish, and going back to
 * where ?from= says. For whoever's signed in.
 */
export default async function MealRoute({
  params,
  searchParams,
}: MealRouteProps) {
  const time = mealTimeSchema.safeParse(await params)
  if (!time.success) notFound()
  const userId = await getSessionUserId()
  if (userId === undefined) redirect('/')

  const query = await searchParams
  const plan = planScopeSchema.optional().safeParse(one(query.plan))
  if (!plan.success) notFound()
  const meal = await mealPlanService.getMeal(userId, plan.data, time.data)
  if (!meal) notFound()

  return (
    <MealPage
      time={time.data}
      meal={meal}
      dishId={dishIn(one(query.dish))}
      from={backTo(one(query.from))}
    />
  )
}
