'use client'

import { useChosenMethod } from './chosen-method'
import type { ShownStepCountProps } from './types'

/** How many steps show with the method chosen, as the steps' tab says. */
export function ShownStepCount({
  recipeId,
  counts,
  defaultMethod,
}: Readonly<ShownStepCountProps>) {
  const names = counts.map(({ name }) => name)
  const [chosen] = useChosenMethod(recipeId, names, defaultMethod)

  return counts.find(({ name }) => name === chosen)?.count
}
