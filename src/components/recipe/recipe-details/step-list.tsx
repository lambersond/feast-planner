import { groupBySection } from '@/utils/group-by-section'
import type { RecipeDetail } from '@/schemas/recipe-schema'

export type Step = RecipeDetail['steps'][number]

/** A heading over a group of ingredients or steps, like "For the sauce". */
export function GroupHeading({ children }: Readonly<{ children: string }>) {
  return (
    <h3 className='text-sm font-semibold text-text-secondary'>{children}</h3>
  )
}

type StepListProps = {
  steps: Step[]
  /** The number of the first, when steps come before these. */
  first?: number
  /**
   * The section the steps open in that's already named, as a method's is
   * by the method chosen, so it isn't named again over them.
   */
  named?: string
}

/**
 * Steps numbered in order, under the headings of their sections. Its
 * groups are the parent's own children, so they're spaced as its others.
 */
export function StepList({ steps, first = 1, named }: Readonly<StepListProps>) {
  const groups = groupBySection(
    steps.map((step, index) => ({ ...step, number: first + index })),
  )

  return groups.map(({ section, items }, index) => (
    <div key={`${section}-${index}`} className='flex flex-col gap-1'>
      {section && !(index === 0 && section === named) && (
        <GroupHeading>{section}</GroupHeading>
      )}
      <ol className='flex flex-col'>
        {items.map(step => (
          <li
            key={step.number}
            className='flex max-w-[64ch] gap-4 border-b border-border-light py-3.5 last:border-b-0 md:gap-5 md:border-b-0'
          >
            <span
              aria-hidden
              className='w-7 shrink-0 font-display text-[1.625rem] leading-none text-primary md:w-9 md:text-3xl'
            >
              {step.number}
            </span>
            <p className='text-lg leading-relaxed text-text-primary/90'>
              {step.text}
            </p>
          </li>
        ))}
      </ol>
    </div>
  ))
}
