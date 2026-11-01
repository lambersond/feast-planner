import { PART_HEADING } from './constants'
import { MethodSteps } from './method-steps'
import { StepList } from './step-list'
import type { StepsProps } from './types'

// Only a recipe with ways to choose between has steps that change in the
// browser; the rest are the server's alone
export function Steps({ recipe, choice }: Readonly<StepsProps>) {
  return (
    <section
      aria-labelledby='steps-heading'
      className='flex flex-col gap-3 md:pt-7'
    >
      <h2 id='steps-heading' className={PART_HEADING}>
        Steps
      </h2>
      {recipe.steps.length === 0 && (
        <p className='text-text-secondary italic'>No steps yet.</p>
      )}
      {choice ? (
        <MethodSteps
          recipeId={recipe.id}
          methods={choice.methods}
          defaultMethod={choice.defaultMethod}
        />
      ) : (
        <StepList steps={recipe.steps} />
      )}
    </section>
  )
}
