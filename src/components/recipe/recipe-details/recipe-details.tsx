import clsx from 'clsx'
import { ChevronLeft, ExternalLink, Flag, UserRound } from 'lucide-react'
import Link from 'next/link'
import { whose } from '../added-by'
import { RecipeActions } from '../recipe-actions'
import { CookingMode } from './cooking-mode'
import { MethodSteps, ShownStepCount } from './method-steps'
import { PhotoBusyProvider } from './photo-busy'
import { RecipePhoto } from './recipe-photo'
import { RecipeTabs } from './recipe-tabs'
import { GroupHeading, type Step, StepList } from './step-list'
import { PRIVACY_CONTACT } from '@/components/privacy'
import { SITE_URL } from '@/constants'
import {
  methodInTitle,
  methodsOf,
  type RecipeMethods,
} from '@/utils/cooking-methods'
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
    [
      'Calories',
      recipe.calories
        ? `${recipe.calories.toLocaleString('en-US')} a serving`
        : '',
    ],
  ].filter(([, value]) => value)

  if (facts.length === 0) return

  // Three to a row on phones; one row with dividers on larger screens
  return (
    <dl className='grid grid-cols-3 gap-x-2 gap-y-3 border-y border-border-light py-3 md:flex md:flex-wrap md:gap-0 md:py-0'>
      {facts.map(([label, value]) => (
        <div
          key={label}
          className={clsx(
            'md:border-l md:border-border-light md:px-6 md:py-3.5 md:first:border-l-0 md:first:pl-0 md:last:pr-0',
            label === 'Calories' && 'max-md:col-span-2',
          )}
        >
          <dt className='text-sm text-text-secondary'>{label}</dt>
          <dd className='font-semibold md:text-xl'>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

// On phones the tabs name each part, so the headings are for screen readers
const PART_HEADING = 'font-display text-[1.75rem] max-md:sr-only'

function Ingredients({ recipe }: Readonly<{ recipe: RecipeDetail }>) {
  const groups = groupBySection(recipe.ingredients)

  return (
    <section
      aria-labelledby='ingredients-heading'
      className='flex flex-col gap-3 md:rounded-3xl md:bg-card md:p-7'
    >
      <h2 id='ingredients-heading' className={PART_HEADING}>
        Ingredients
      </h2>
      {recipe.ingredients.length === 0 && (
        <p className='text-text-secondary italic'>No ingredients yet.</p>
      )}
      {groups.map(({ section, items }, index) => (
        <div key={`${section}-${index}`} className='flex flex-col gap-1'>
          {section && <GroupHeading>{section}</GroupHeading>}
          <ul className='flex flex-col divide-y divide-border-light'>
            {items.map((ingredient, item) => (
              // The amounts line up in a column of their own
              <li
                key={item}
                className='flex gap-3 py-3 text-[1.0625rem] md:py-2.75 md:text-base'
              >
                <span className='w-18 shrink-0 font-bold text-text-primary md:w-19'>
                  {ingredient.quantity}
                </span>
                <span className='min-w-0 text-text-primary/90'>
                  {ingredient.name}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

type MethodChoice = {
  methods: RecipeMethods<Step>
  /** The one the recipe's title names, or else its first. */
  defaultMethod: string
}

// The ways to cook a recipe that gives more than one, such as Instant Pot
// and stovetop, worked out from its steps' sections as it's shown, so
// recipes saved before get them too
function methodChoiceOf(recipe: RecipeDetail): MethodChoice | undefined {
  const methods = methodsOf(recipe.steps)
  if (!methods) return

  const { name } =
    methodInTitle(recipe.title, methods.methods) ?? methods.methods[0]
  return { methods, defaultMethod: name }
}

// How many steps show with each of the ways, for the steps' tab
function countsOf({ methods: { before, methods, after } }: MethodChoice) {
  return methods.map(({ name, steps }) => ({
    name,
    count: before.length + steps.length + after.length,
  }))
}

type StepsProps = { recipe: RecipeDetail; choice?: MethodChoice }

// Only a recipe with ways to choose between has steps that change in the
// browser; the rest are the server's alone
function Steps({ recipe, choice }: Readonly<StepsProps>) {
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

// An email saying which recipe, for anyone who thinks a public one shouldn't
// be up, such as for a photo that isn't its author's to share
function reportLink(recipe: RecipeDetail) {
  const subject = `Report a recipe: ${recipe.title}`
  const body = `${SITE_URL}/recipes/${recipe.id}\n\nWhat’s wrong with it:\n`
  return `mailto:${PRIVACY_CONTACT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

type RecipeDetailsProps = {
  recipe: RecipeDetail
  isAuthor: boolean
  /** Whether someone's signed in, so has recipes of their own to go back to. */
  signedIn: boolean
}

/**
 * A recipe's photo, details, ingredients and steps, saying whose it is when
 * it's another household member's, with Cooking mode to keep the screen on.
 */
export function RecipeDetails({
  recipe,
  isAuthor,
  signedIn,
}: Readonly<RecipeDetailsProps>) {
  const choice = methodChoiceOf(recipe)

  return (
    <>
      <article className='flex w-full max-w-6xl flex-col gap-8 pt-4 md:gap-14 md:pt-8'>
        <div className='flex flex-col gap-4 md:gap-6'>
          {signedIn && (
            <Link
              href='/my-recipes'
              className='-ml-1 inline-flex min-h-11 items-center gap-1 self-start rounded-lg pr-2 font-semibold text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
            >
              <ChevronLeft aria-hidden className='size-5' />
              My recipes
            </Link>
          )}
          <PhotoBusyProvider>
            <header className='flex flex-col gap-5 md:flex-row md:flex-wrap md:gap-10'>
              <RecipePhoto
                recipeId={recipe.id}
                imageUrl={recipe.imageUrl}
                isAuthor={isAuthor}
              />
              <div className='flex min-w-0 flex-col gap-3 md:flex-[999_1_26rem] md:gap-4.5'>
                <h1 className='font-display text-[2rem] leading-tight text-balance md:text-5xl lg:text-[3.5rem] lg:leading-[1.04]'>
                  {recipe.title}
                </h1>
                {recipe.addedBy && (
                  // Another household member's, which only they can change
                  <p className='-mt-1 flex items-center gap-1.5 font-semibold text-text-secondary md:-mt-2'>
                    <UserRound aria-hidden className='size-4 shrink-0' />
                    {`${whose(recipe.addedBy)} recipe`}
                  </p>
                )}
                {recipe.sourceUrl && (
                  <p className='text-text-secondary'>
                    From{' '}
                    <a
                      href={recipe.sourceUrl}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='inline-flex items-center gap-1 font-semibold text-primary hover:underline'
                    >
                      {recipe.sourceName || siteOf(recipe.sourceUrl)}
                      <ExternalLink aria-hidden className='size-3.5' />
                    </a>
                  </p>
                )}
                {recipe.description && (
                  <p className='max-w-[60ch] leading-relaxed text-text-primary/90 md:text-lg'>
                    {recipe.description}
                  </p>
                )}
                <Facts recipe={recipe} />
                {recipe.tags.length > 0 && (
                  <ul className='flex flex-wrap gap-2' aria-label='Tags'>
                    {recipe.tags.map(tag => (
                      <li
                        key={tag}
                        className='rounded-full bg-tertiary px-3 py-1 text-sm text-text-primary/90'
                      >
                        {tag}
                      </li>
                    ))}
                  </ul>
                )}
                <RecipeActions recipe={recipe} isAuthor={isAuthor} />
              </div>
            </header>
          </PhotoBusyProvider>
        </div>

        <RecipeTabs
          ingredients={<Ingredients recipe={recipe} />}
          steps={<Steps recipe={recipe} choice={choice} />}
          ingredientCount={recipe.ingredients.length}
          stepCount={
            choice ? (
              <ShownStepCount
                recipeId={recipe.id}
                counts={countsOf(choice)}
                defaultMethod={choice.defaultMethod}
              />
            ) : (
              recipe.steps.length
            )
          }
        />

        {recipe.public && !isAuthor && (
          <a
            href={reportLink(recipe)}
            className='-ml-1 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg pr-2 text-sm font-semibold text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
          >
            <Flag aria-hidden className='size-4' />
            Report this recipe
          </a>
        )}
      </article>
      {/* A new recipe starts with it off, letting the screen go off again */}
      <CookingMode key={recipe.id} signedIn={signedIn} />
    </>
  )
}
