'use client'

import { use } from 'react'
import { useChosenMethod } from './chosen-method'
import { PrintingMethodContext } from './printing-method'
import { StepList } from './step-list'
import type { MethodStepsProps } from './types'

/**
 * The printed steps of a recipe that gives more than one way to cook it:
 * the shared steps, the steps of the way picked to print, or else of the
 * way chosen on the page, under its heading, then the shared steps after
 * them, numbered through, as the page has them.
 */
export function PrintedMethodSteps({
  recipeId,
  methods: { before, methods, after },
  defaultMethod,
}: Readonly<MethodStepsProps>) {
  const names = methods.map(({ name }) => name)
  const [chosen] = useChosenMethod(recipeId, names, defaultMethod)
  const printing = use(PrintingMethodContext) ?? chosen
  const method = methods.find(({ name }) => name === printing) ?? methods[0]

  return (
    <>
      <StepList steps={before} />
      <StepList steps={method.steps} first={before.length + 1} />
      <StepList steps={after} first={before.length + method.steps.length + 1} />
    </>
  )
}
