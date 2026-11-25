import { groupBySection } from './group-by-section'
import { GroupHeading } from './group-heading'
import type { StepListProps } from './types'

/**
 * Steps numbered in order, under the headings of their sections. Its
 * groups are the parent's own children, so they're spaced as its others.
 */
export function StepList({
  steps,
  first = 1,
  named,
  level,
}: Readonly<StepListProps>) {
  const groups = groupBySection(
    steps.map((step, index) => ({ ...step, number: first + index })),
  )

  return groups.map(({ section, items }, index) => (
    <div key={`${section}-${index}`} className='flex flex-col gap-1'>
      {section && !(index === 0 && section === named) && (
        <GroupHeading level={level}>{section}</GroupHeading>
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
