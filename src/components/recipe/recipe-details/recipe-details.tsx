import { ExternalLink } from 'lucide-react'
import Image from 'next/image'
import { RecipeActions } from '../recipe-actions'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import { groupBySection } from '@/utils/group-by-section'
import type { RecipeDetail } from '@/schemas/recipe-schema'

function siteOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function Facts({ recipe }: Readonly<{ recipe: RecipeDetail }>) {
  const facts = [
    ['Prep', formatMinutes(recipe.prepTime)],
    ['Cook', formatMinutes(recipe.cookTime)],
    ['Total', formatMinutes(totalMinutes(recipe))],
    ['Servings', recipe.servings ? String(recipe.servings) : ''],
  ].filter(([, value]) => value)

  if (facts.length === 0) return

  return (
    <dl className='flex flex-wrap gap-x-8 gap-y-3'>
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className='text-xs font-semibold tracking-wide text-slate-400 uppercase'>
            {label}
          </dt>
          <dd className='mt-0.5 font-medium'>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function GroupHeading({ children }: Readonly<{ children: string }>) {
  return (
    <h3 className='text-xs font-semibold tracking-wide text-slate-400 uppercase'>
      {children}
    </h3>
  )
}

/** A recipe's photo, details, ingredients and steps. */
export function RecipeDetails({
  recipe,
  isAuthor,
}: Readonly<{ recipe: RecipeDetail; isAuthor: boolean }>) {
  const ingredientGroups = groupBySection(recipe.ingredients)
  const stepGroups = groupBySection(
    recipe.steps.map((step, index) => ({ ...step, number: index + 1 })),
  )

  return (
    <article className='mt-8 flex w-full max-w-5xl flex-col gap-10'>
      <header className='flex flex-col gap-6 md:flex-row'>
        {recipe.imageUrl && (
          <div className='relative aspect-4/3 w-full shrink-0 overflow-hidden rounded-2xl bg-slate-800 shadow-xl md:w-80'>
            <Image
              src={recipe.imageUrl}
              alt={recipe.title}
              fill
              preload
              sizes='(min-width: 768px) 320px, 100vw'
              className='object-cover'
            />
          </div>
        )}
        <div className='flex min-w-0 flex-col gap-4'>
          <h1 className='text-3xl font-bold tracking-tight text-balance md:text-4xl'>
            {recipe.title}
          </h1>
          {recipe.sourceUrl && (
            <p className='text-sm text-slate-400'>
              From{' '}
              <a
                href={recipe.sourceUrl}
                target='_blank'
                rel='noopener noreferrer'
                className='inline-flex items-center gap-1 text-sky-300 hover:underline'
              >
                {recipe.sourceName || siteOf(recipe.sourceUrl)}
                <ExternalLink className='size-3.5' />
              </a>
            </p>
          )}
          {recipe.description && (
            <p className='text-slate-300'>{recipe.description}</p>
          )}
          <Facts recipe={recipe} />
          {recipe.tags.length > 0 && (
            <ul className='flex flex-wrap gap-2' aria-label='Tags'>
              {recipe.tags.map(tag => (
                <li
                  key={tag}
                  className='rounded-full bg-slate-700/70 px-2.5 py-0.5 text-xs font-medium text-slate-200'
                >
                  {tag}
                </li>
              ))}
            </ul>
          )}
          <RecipeActions recipe={recipe} isAuthor={isAuthor} />
        </div>
      </header>

      <div className='grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'>
        <section
          aria-labelledby='ingredients-heading'
          className='flex flex-col gap-4'
        >
          <h2 id='ingredients-heading' className='text-xl font-semibold'>
            Ingredients
          </h2>
          {recipe.ingredients.length === 0 && (
            <p className='text-slate-400'>No ingredients yet.</p>
          )}
          {ingredientGroups.map(({ section, items }, index) => (
            <div key={`${section}-${index}`} className='flex flex-col gap-2'>
              {section && <GroupHeading>{section}</GroupHeading>}
              <ul className='flex flex-col divide-y divide-slate-800'>
                {items.map((ingredient, item) => (
                  <li key={item} className='py-2'>
                    {ingredient.quantity && (
                      <span className='font-semibold text-slate-50'>
                        {ingredient.quantity}{' '}
                      </span>
                    )}
                    <span className='text-slate-300'>{ingredient.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section
          aria-labelledby='steps-heading'
          className='flex flex-col gap-4'
        >
          <h2 id='steps-heading' className='text-xl font-semibold'>
            Steps
          </h2>
          {recipe.steps.length === 0 && (
            <p className='text-slate-400'>No steps yet.</p>
          )}
          {stepGroups.map(({ section, items }, index) => (
            <div key={`${section}-${index}`} className='flex flex-col gap-3'>
              {section && <GroupHeading>{section}</GroupHeading>}
              <ol className='flex flex-col gap-5'>
                {items.map(step => (
                  <li key={step.number} className='flex gap-4'>
                    <span
                      className='grid size-7 shrink-0 place-items-center rounded-full bg-sky-400/15 text-sm font-semibold text-sky-300'
                      aria-hidden
                    >
                      {step.number}
                    </span>
                    <p className='pt-0.5 leading-relaxed text-slate-200'>
                      {step.text}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      </div>
    </article>
  )
}
