import Chip from '@mui/material/Chip'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import Image from 'next/image'
import { RecipeActions } from '../recipe-actions'
import { formatMinutes } from '@/utils/format-minutes'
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
  const total = recipe.totalTime || recipe.prepTime + recipe.cookTime
  const facts = [
    ['Prep', formatMinutes(recipe.prepTime)],
    ['Cook', formatMinutes(recipe.cookTime)],
    ['Total', formatMinutes(total)],
    ['Servings', recipe.servings ? String(recipe.servings) : ''],
  ].filter(([, value]) => value)

  if (facts.length === 0) return

  return (
    <dl className='flex flex-wrap gap-x-8 gap-y-2'>
      {facts.map(([label, value]) => (
        <div key={label}>
          <Typography component='dt' variant='overline' color='textSecondary'>
            {label}
          </Typography>
          <Typography component='dd' className='font-medium'>
            {value}
          </Typography>
        </div>
      ))}
    </dl>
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
    <article className='w-full max-w-(--breakpoint-lg) mt-8 mb-16 flex flex-col gap-8'>
      <header className='flex flex-col md:flex-row gap-6'>
        {recipe.imageUrl && (
          <div className='relative w-full md:w-80 aspect-4/3 rounded-xl overflow-hidden shrink-0 shadow-xl'>
            <Image
              src={recipe.imageUrl}
              alt={recipe.title}
              fill
              priority
              sizes='(min-width: 768px) 320px, 100vw'
              className='object-cover'
            />
          </div>
        )}
        <div className='flex flex-col gap-3 min-w-0'>
          <Typography
            variant='h3'
            component='h1'
            className='text-4xl md:text-5xl'
          >
            {recipe.title}
          </Typography>
          {recipe.sourceUrl && (
            <Typography variant='body2' color='textSecondary'>
              From{' '}
              <MuiLink
                href={recipe.sourceUrl}
                target='_blank'
                rel='noopener noreferrer'
              >
                {recipe.sourceName || siteOf(recipe.sourceUrl)}
              </MuiLink>
            </Typography>
          )}
          {recipe.description && <Typography>{recipe.description}</Typography>}
          <Facts recipe={recipe} />
          {recipe.tags.length > 0 && (
            <ul
              className='flex flex-wrap gap-2 list-none p-0 m-0'
              aria-label='Tags'
            >
              {recipe.tags.map(tag => (
                <li key={tag}>
                  <Chip label={tag} size='small' />
                </li>
              ))}
            </ul>
          )}
          <RecipeActions recipe={recipe} isAuthor={isAuthor} />
        </div>
      </header>

      <div className='grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'>
        <section aria-labelledby='ingredients-heading'>
          <Typography variant='h5' component='h2' id='ingredients-heading'>
            Ingredients
          </Typography>
          {recipe.ingredients.length === 0 && (
            <Typography color='textSecondary' className='mt-2'>
              No ingredients yet.
            </Typography>
          )}
          {ingredientGroups.map(({ section, items }, index) => (
            <div key={`${section}-${index}`} className='mt-3'>
              {section && (
                <Typography variant='overline' component='h3'>
                  {section}
                </Typography>
              )}
              <ul className='flex flex-col gap-2 list-disc pl-5'>
                {items.map((ingredient, item) => (
                  <li key={item}>
                    {ingredient.quantity && (
                      <span className='font-semibold'>
                        {ingredient.quantity}{' '}
                      </span>
                    )}
                    {ingredient.name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section aria-labelledby='steps-heading'>
          <Typography variant='h5' component='h2' id='steps-heading'>
            Steps
          </Typography>
          {recipe.steps.length === 0 && (
            <Typography color='textSecondary' className='mt-2'>
              No steps yet.
            </Typography>
          )}
          {stepGroups.map(({ section, items }, index) => (
            <div key={`${section}-${index}`} className='mt-3'>
              {section && (
                <Typography variant='overline' component='h3'>
                  {section}
                </Typography>
              )}
              <ol className='flex flex-col gap-4 list-none p-0 mt-2'>
                {items.map(step => (
                  <li key={step.number} className='flex gap-3'>
                    <span
                      className='font-semibold text-sky-400 w-6 shrink-0 text-right'
                      aria-hidden
                    >
                      {step.number}.
                    </span>
                    <span>{step.text}</span>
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
