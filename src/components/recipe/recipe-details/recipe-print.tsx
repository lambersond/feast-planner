import { siteOf } from '../utils/source-site'
import { PART_HEADING } from './constants'
import { Facts } from './facts'
import { Ingredients } from './ingredients'
import { PrintedMethodSteps } from './printed-method-steps'
import { StepList } from './step-list'
import { printedAddressOf } from './utils'
import type { RecipePrintProps } from './types'

/**
 * A recipe as it prints, in place of its page: its title, where it's from,
 * its description and facts, then its ingredients beside its steps, with
 * one way to cook it where it gives more than one, and its page's address
 * at the foot. The swaps the person's kitchen keeps print under their
 * lines. No photo, tags or anything to press. A line or a step is
 * never split between pages, nor a heading from what's under it.
 */
export function RecipePrint({
  recipe,
  yours,
  methods,
}: Readonly<RecipePrintProps>) {
  return (
    <article className='hidden w-full flex-col gap-6 print:flex [&_h2]:break-after-avoid [&_h3]:break-after-avoid [&_li]:break-inside-avoid'>
      <header className='flex flex-col gap-3'>
        <h1 className='font-display text-[2rem] leading-tight text-balance'>
          {recipe.title}
        </h1>
        {recipe.sourceUrl && (
          <p className='text-text-secondary'>
            From{' '}
            <span className='font-semibold text-text-primary'>
              {recipe.sourceName || siteOf(recipe.sourceUrl)}
            </span>
          </p>
        )}
        {recipe.description && (
          <p className='leading-relaxed'>{recipe.description}</p>
        )}
        <Facts recipe={recipe} />
      </header>
      {/* The ingredients the narrower column, and neither padded as on a
          wide screen, whatever the paper's width */}
      <div className='grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-8 print:*:p-0'>
        <Ingredients recipe={recipe} yours={yours} />
        <section className='flex flex-col gap-3'>
          <h2 className={PART_HEADING}>Steps</h2>
          {recipe.steps.length === 0 && (
            <p className='text-text-secondary italic'>No steps yet.</p>
          )}
          {methods ? (
            <PrintedMethodSteps {...methods} />
          ) : (
            <StepList steps={recipe.steps} />
          )}
        </section>
      </div>
      <footer className='text-sm text-text-secondary'>
        {printedAddressOf(recipe)}
      </footer>
    </article>
  )
}
