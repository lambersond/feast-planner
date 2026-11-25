'use client'

import { useChosenMethod } from './chosen-method'
import { MethodChoice } from './method-choice'
import { StepList } from './step-list'
import type { InPart, MethodStepsProps } from './types'

/**
 * The steps of a recipe that gives more than one way to cook it: the steps
 * every way shares, a choice of the ways, and the chosen way's steps, then
 * the shared steps after them, numbered through what's shown. The choice is
 * remembered for the recipe on this device.
 */
export function MethodSteps({
  recipeId,
  methods: { before, methods, after },
  defaultMethod,
  level,
}: Readonly<MethodStepsProps & InPart>) {
  const names = methods.map(({ name }) => name)
  const [chosen, choose] = useChosenMethod(recipeId, names, defaultMethod)
  const method = methods.find(({ name }) => name === chosen) ?? methods[0]

  return (
    <>
      <StepList steps={before} level={level} />
      <MethodChoice names={names} chosen={method.name} onChoose={choose} />
      <StepList
        steps={method.steps}
        first={before.length + 1}
        named={method.section}
        level={level}
      />
      <StepList
        steps={after}
        first={before.length + method.steps.length + 1}
        level={level}
      />
    </>
  )
}
