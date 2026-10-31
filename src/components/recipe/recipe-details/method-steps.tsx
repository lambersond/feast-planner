'use client'

import { useId } from 'react'
import { useChosenMethod } from './chosen-method'
import { type Step, StepList } from './step-list'
import type { RecipeMethods } from '@/utils/cooking-methods'

type MethodChoiceProps = {
  names: string[]
  chosen: string
  onChoose: (name: string) => void
}

// Which way to cook it, as a row of options that wraps where the names
// don't fit on one line, as on phones
function MethodChoice({
  names,
  chosen,
  onChoose,
}: Readonly<MethodChoiceProps>) {
  const group = useId()

  return (
    <fieldset>
      <legend className='mb-2 text-sm font-semibold text-text-secondary'>
        Method
      </legend>
      <div className='flex w-full flex-wrap gap-1 rounded-2xl bg-card p-1 md:w-fit md:max-w-full'>
        {names.map(name => (
          <label key={name} className='flex-auto cursor-pointer'>
            <input
              type='radio'
              name={group}
              value={name}
              checked={chosen === name}
              onChange={() => onChoose(name)}
              className='peer sr-only'
            />
            <span className='flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-center font-semibold text-text-secondary transition-colors peer-checked:bg-text-primary peer-checked:font-bold peer-checked:text-page peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary hover:text-text-primary peer-checked:hover:text-page'>
              {name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

type MethodStepsProps = {
  recipeId: number
  methods: RecipeMethods<Step>
  /** The method shown until another's chosen on this device. */
  defaultMethod: string
}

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
}: Readonly<MethodStepsProps>) {
  const names = methods.map(({ name }) => name)
  const [chosen, choose] = useChosenMethod(recipeId, names, defaultMethod)
  const method = methods.find(({ name }) => name === chosen) ?? methods[0]

  return (
    <>
      <StepList steps={before} />
      <MethodChoice names={names} chosen={method.name} onChoose={choose} />
      <StepList
        steps={method.steps}
        first={before.length + 1}
        named={method.section}
      />
      <StepList steps={after} first={before.length + method.steps.length + 1} />
    </>
  )
}

type ShownStepCountProps = {
  recipeId: number
  /** How many steps show with each method, by its name. */
  counts: { name: string; count: number }[]
  defaultMethod: string
}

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
